import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiProblemError,
  apiRequest,
  clearSessionTokens,
  fromMinor,
  getAccessToken,
  setAccessToken,
  toMinor,
} from "./client";

describe("minor currency helpers", () => {
  it("converts between piasters and EGP without float drift", () => {
    expect(fromMinor(52000)).toBe(520);
    expect(fromMinor(1999)).toBe(19.99);
    expect(toMinor(520)).toBe(52000);
    expect(toMinor(19.99)).toBe(1999);
  });
});

describe("apiRequest security & single-flight refresh", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearSessionTokens("staff");
    clearSessionTokens("customer");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("sends Authorization, formatted If-Match, Idempotency-Key, and credentials: include", async () => {
    setAccessToken("staff", "tok-123");
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(init?.credentials).toBe("include");
      expect(headers.get("Authorization")).toBe("Bearer tok-123");
      expect(headers.get("If-Match")).toBe('"3"');
      expect(headers.get("Idempotency-Key")).toBe("idem-abc");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await apiRequest<{ ok: boolean }>("/api/v1/admin/orders", {
      method: "POST",
      channel: "staff",
      ifMatch: 3,
      idempotencyKey: "idem-abc",
      body: { a: 1 },
    });

    expect(res).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("coalesces concurrent 401s into a single refresh call with X-Requested-With: fetch", async () => {
    setAccessToken("staff", "expired-tok");
    let refreshCalls = 0;

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (url.endsWith("/api/v1/admin/auth/refresh")) {
        refreshCalls++;
        expect(init?.credentials).toBe("include");
        expect(headers.get("X-Requested-With")).toBe("fetch");
        return new Response(JSON.stringify({ accessToken: "fresh-tok", expiresIn: 900 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (headers.get("Authorization") === "Bearer expired-tok") {
        return new Response(
          JSON.stringify({ status: 401, code: "TOKEN_EXPIRED", messageAr: "انتهت الجلسة" }),
          { status: 401, headers: { "content-type": "application/problem+json" } },
        );
      }
      expect(headers.get("Authorization")).toBe("Bearer fresh-tok");
      return new Response(JSON.stringify({ data: url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const [a, b] = await Promise.all([
      apiRequest<{ data: string }>("/api/v1/admin/products", { channel: "staff" }),
      apiRequest<{ data: string }>("/api/v1/admin/orders", { channel: "staff" }),
    ]);

    expect(refreshCalls).toBe(1);
    expect(getAccessToken("staff")).toBe("fresh-tok");
    expect(a.data).toContain("/products");
    expect(b.data).toContain("/orders");
  });

  it("parses application/problem+json into ApiProblemError", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          status: 422,
          code: "VALIDATION_FAILED",
          messageAr: "تحقق من البيانات المدخلة",
          errors: [{ path: "phone", code: "invalid", messageAr: "رقم غير صالح" }],
        }),
        { status: 422, headers: { "content-type": "application/problem+json" } },
      ),
    ) as unknown as typeof fetch;

    await expect(apiRequest("/api/v1/auth/login", { method: "POST", body: {} })).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiProblemError &&
        err.status === 422 &&
        err.code === "VALIDATION_FAILED" &&
        err.errors.length === 1,
    );
  });
});
