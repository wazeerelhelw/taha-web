export type AuthChannel = "customer" | "staff";

export type ProblemFieldError = {
  path: string;
  code: string;
  messageAr: string;
};

export type ProblemPayload = {
  type?: string;
  title?: string;
  status: number;
  code: string;
  messageAr: string;
  requestId?: string;
  errors?: ProblemFieldError[];
  params?: Record<string, unknown>;
};

export class ApiProblemError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageAr: string;
  readonly requestId?: string;
  readonly errors: ProblemFieldError[];
  readonly params?: Record<string, unknown>;

  constructor(payload: ProblemPayload) {
    super(payload.messageAr || payload.title || payload.code || "حدث خطأ غير متوقع");
    this.name = "ApiProblemError";
    this.status = payload.status;
    this.code = payload.code;
    this.messageAr = payload.messageAr || "حدث خطأ غير متوقع، حاول مرة أخرى";
    if (payload.requestId !== undefined) this.requestId = payload.requestId;
    this.errors = payload.errors ?? [];
    if (payload.params !== undefined) this.params = payload.params;
  }
}

export class NetworkError extends Error {
  constructor(message = "تعذر الاتصال بالخادم") {
    super(message);
    this.name = "NetworkError";
  }
}

export function isNetworkError(err: unknown): err is NetworkError {
  return err instanceof NetworkError;
}

export function getApiBaseUrl(): string {
  const envUrl =
    (typeof import.meta !== "undefined" && import.meta.env?.["VITE_API_URL"]) ||
    (typeof process !== "undefined" ? process.env?.["VITE_API_URL"] : undefined);
  return String(envUrl || "http://localhost:8080")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/i, "");
}

// Convert between piasters (*Minor integers from backend) and EGP display numbers
export const fromMinor = (minor: number): number => Math.round(minor) / 100;
export const toMinor = (egp: number): number => Math.round(egp * 100);

// Access tokens are kept strictly in module memory — never persisted to localStorage or sessionStorage.
const memoryTokens: Record<AuthChannel, string | null> = {
  customer: null,
  staff: null,
};

const refreshLocks: Record<AuthChannel, Promise<string | null> | null> = {
  customer: null,
  staff: null,
};

const sessionExpiredListeners = new Set<(channel: AuthChannel) => void>();

export function setAccessToken(channel: AuthChannel, token: string | null) {
  memoryTokens[channel] = token;
}

export function getAccessToken(channel: AuthChannel): string | null {
  return memoryTokens[channel];
}

export function clearSessionTokens(channel: AuthChannel) {
  memoryTokens[channel] = null;
}

export function onSessionExpired(channel: AuthChannel, cb: () => void): () => void {
  const wrapped = (expiredChannel: AuthChannel) => {
    if (expiredChannel === channel) cb();
  };
  sessionExpiredListeners.add(wrapped);
  return () => sessionExpiredListeners.delete(wrapped);
}

function notifySessionExpired(channel: AuthChannel) {
  for (const cb of sessionExpiredListeners) {
    try {
      cb(channel);
    } catch {
      /* ignore listener errors */
    }
  }
}

export async function refreshAccessToken(channel: AuthChannel): Promise<string | null> {
  if (refreshLocks[channel]) {
    return refreshLocks[channel];
  }

  const refreshPath = channel === "staff" ? "/api/v1/admin/auth/refresh" : "/api/v1/auth/refresh";
  const promise = (async () => {
    try {
      const res = await fetch(`${getApiBaseUrl()}${refreshPath}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-Requested-With": "fetch",
        },
      });
      if (!res.ok) {
        memoryTokens[channel] = null;
        return null;
      }
      const data = (await res.json()) as { accessToken?: string };
      const token = data.accessToken ?? null;
      memoryTokens[channel] = token;
      return token;
    } catch {
      return null;
    } finally {
      refreshLocks[channel] = null;
    }
  })();

  refreshLocks[channel] = promise;
  return promise;
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | undefined;
  channel?: AuthChannel | "public" | undefined;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined> | undefined;
  ifMatch?: string | number | undefined;
  idempotencyKey?: string | undefined;
  skipRefresh?: boolean | undefined;
  signal?: AbortSignal | undefined;
};

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const base = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) return base;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

async function parseProblemResponse(res: Response): Promise<ApiProblemError> {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/problem+json") || contentType.includes("application/json")) {
    try {
      const json = (await res.json()) as Partial<ProblemPayload>;
      return new ApiProblemError({
        status: json.status ?? res.status,
        code: json.code ?? `HTTP_${res.status}`,
        messageAr: json.messageAr ?? "حدث خطأ أثناء تنفيذ الطلب",
        ...(json.type !== undefined && { type: json.type }),
        ...(json.title !== undefined && { title: json.title }),
        ...(json.requestId !== undefined && { requestId: json.requestId }),
        ...(json.errors !== undefined && { errors: json.errors }),
        ...(json.params !== undefined && { params: json.params }),
      });
    } catch {
      /* fall through to generic error */
    }
  }
  return new ApiProblemError({
    status: res.status,
    code: `HTTP_${res.status}`,
    messageAr: res.status === 401 ? "يرجى تسجيل الدخول" : "حدث خطأ غير متوقع، حاول مرة أخرى",
  });
}

export async function apiRequestWithMeta<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<{ data: T; etag: string | null }> {
  const {
    method = "GET",
    channel = "public",
    body,
    query,
    ifMatch,
    idempotencyKey,
    skipRefresh = false,
    signal,
  } = opts;

  const url = buildUrl(path, query);

  const execute = async (overrideToken?: string | null): Promise<Response> => {
    const headers = new Headers();
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (channel !== "public") {
      const token = overrideToken !== undefined ? overrideToken : memoryTokens[channel];
      if (token) headers.set("Authorization", `Bearer ${token}`);
    }
    if (ifMatch !== undefined) {
      const raw = String(ifMatch).trim();
      headers.set("If-Match", raw.startsWith('"') ? raw : `"${raw}"`);
    }
    if (idempotencyKey) {
      headers.set("Idempotency-Key", idempotencyKey);
    }

    try {
      return await fetch(url, {
        method,
        credentials: "include",
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        ...(signal ? { signal } : {}),
      });
    } catch {
      throw new NetworkError();
    }
  };

  let res = await execute();

  if (res.status === 401 && channel !== "public" && !skipRefresh) {
    const newToken = await refreshAccessToken(channel);
    if (newToken) {
      res = await execute(newToken);
    } else {
      notifySessionExpired(channel);
    }
  }

  if (!res.ok) {
    throw await parseProblemResponse(res);
  }

  const etag = res.headers.get("etag");
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return { data: undefined as T, etag };
  }

  const text = await res.text();
  if (!text) return { data: undefined as T, etag };
  return { data: JSON.parse(text) as T, etag };
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { data } = await apiRequestWithMeta<T>(path, opts);
  return data;
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  channel: AuthChannel = "staff",
): Promise<T> {
  const url = buildUrl(path);
  const execute = async (overrideToken?: string | null) => {
    const headers = new Headers();
    const token = overrideToken !== undefined ? overrideToken : memoryTokens[channel];
    if (token) headers.set("Authorization", `Bearer ${token}`);
    try {
      return await fetch(url, {
        method: "POST",
        credentials: "include",
        headers,
        body: formData,
      });
    } catch {
      throw new NetworkError();
    }
  };

  let res = await execute();
  if (res.status === 401) {
    const newToken = await refreshAccessToken(channel);
    if (newToken) res = await execute(newToken);
    else notifySessionExpired(channel);
  }
  if (!res.ok) throw await parseProblemResponse(res);
  return (await res.json()) as T;
}

export async function apiDownloadBlob(
  path: string,
  query?: RequestOptions["query"],
  channel: AuthChannel = "staff",
): Promise<Blob> {
  const url = buildUrl(path, query);
  const execute = async (overrideToken?: string | null) => {
    const headers = new Headers();
    const token = overrideToken !== undefined ? overrideToken : memoryTokens[channel];
    if (token) headers.set("Authorization", `Bearer ${token}`);
    try {
      return await fetch(url, { method: "GET", credentials: "include", headers });
    } catch {
      throw new NetworkError();
    }
  };

  let res = await execute();
  if (res.status === 401) {
    const newToken = await refreshAccessToken(channel);
    if (newToken) res = await execute(newToken);
    else notifySessionExpired(channel);
  }
  if (!res.ok) throw await parseProblemResponse(res);
  return res.blob();
}
