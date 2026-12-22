import { getAccessToken } from "./client";

export type WsEntityScope =
  | "products"
  | "categories"
  | "branches"
  | "offers"
  | "coupons"
  | "hero"
  | "site-config"
  | "settings"
  | "orders"
  | "inventory"
  | "customers"
  | "messages"
  | "delivery-zones"
  | "users"
  | "permissions"
  | "favorites"
  | "notifications"
  | "all";

export const WS_INVALIDATE_EVENT = "abutaha-ws-invalidate";

function getWsUrl(): string {
  const explicit = import.meta.env["VITE_WS_URL"];
  if (explicit) return String(explicit).replace(/\/+$/, "");
  const base =
    (import.meta.env["VITE_API_URL"] ? String(import.meta.env["VITE_API_URL"]) : "") ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:").replace(/\/+$/, "");
  return `${wsBase}/api/v1/ws`;
}

function normalizeScope(raw: string): WsEntityScope | null {
  const s = raw.toLowerCase();
  if (s.includes("order")) return "orders";
  if (s.includes("inventor") || s.includes("stock")) return "inventory";
  if (s.includes("product")) return "products";
  if (s.includes("categor")) return "categories";
  if (s.includes("branch")) return "branches";
  if (s.includes("offer")) return "offers";
  if (s.includes("coupon")) return "coupons";
  if (s.includes("hero") || s.includes("slide")) return "hero";
  if (s.includes("site-config") || s.includes("site_config")) return "site-config";
  if (s.includes("delivery-zone") || s.includes("delivery_zone") || s.includes("zone")) return "delivery-zones";
  if (s.includes("permission")) return "permissions";
  if (s.includes("user")) return "users";
  if (s.includes("setting")) return "settings";
  if (s.includes("customer")) return "customers";
  if (s.includes("message")) return "messages";
  if (s.includes("favorite")) return "favorites";
  if (s.includes("notif")) return "notifications";
  return null;
}

function extractScopes(payload: Record<string, unknown>): WsEntityScope[] {
  const scopes = new Set<WsEntityScope>();
  const candidates = [
    payload["entity"],
    payload["resource"],
    payload["topic"],
    payload["channel"],
    payload["event"],
    payload["type"],
  ];
  for (const c of candidates) {
    if (typeof c === "string") {
      const mapped = normalizeScope(c);
      if (mapped) scopes.add(mapped);
    }
  }
  if (Array.isArray(payload["entities"])) {
    for (const item of payload["entities"]) {
      if (typeof item === "string") {
        const mapped = normalizeScope(item);
        if (mapped) scopes.add(mapped);
      }
    }
  }
  return Array.from(scopes);
}

class RealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private backoffMs = 1000;
  private started = false;
  private listenersAttached = false;
  private trackedTokens = new Set<string>();

  start() {
    if (typeof window === "undefined" || typeof WebSocket === "undefined") return;
    if (this.started) return;
    this.started = true;

    if (!this.listenersAttached) {
      this.listenersAttached = true;
      window.addEventListener("abutaha-staff-ready", () => this.authenticate("staff"));
      window.addEventListener("abutaha-customer-ready", () => this.authenticate("customer"));
    }

    this.connect();
  }

  trackOrder(token: string) {
    const clean = token.trim();
    if (!clean) return;
    this.trackedTokens.add(clean);
    if (!this.started) this.start();
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify({ type: "track", token: clean }));
    } catch {
      /* ignore */
    }
  }
  authenticate(preferred?: "staff" | "customer") {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const token =
      (preferred ? getAccessToken(preferred) : null) ??
      getAccessToken("staff") ??
      getAccessToken("customer");
    if (!token) return;
    try {
      this.ws.send(JSON.stringify({ type: "auth", token }));
    } catch {
      /* ignore */
    }
  }

  private connect() {
    if (!this.started) return;
    try {
      const url = getWsUrl();
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.backoffMs = 1000;
        this.authenticate();
        for (const t of this.trackedTokens) {
          try {
            ws.send(JSON.stringify({ type: "track", token: t }));
          } catch {
            /* ignore */
          }
        }
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
          const type = String(parsed["type"] ?? parsed["event"] ?? "").toLowerCase();
          if (type === "ping" || type === "pong" || type === "auth_ok" || type === "authenticated" || type === "welcome" || type === "track_ok" || type === "track_failed" || type === "auth_failed" || type === "auth_expired" || type === "error") {
            return;
          }
          const scopes = extractScopes(parsed);
          const effective: WsEntityScope[] = scopes.length ? scopes : ["all"];
          window.dispatchEvent(
            new CustomEvent(WS_INVALIDATE_EVENT, {
              detail: { scopes: effective, raw: parsed },
            }),
          );
        } catch {
          /* ignore non-JSON frames */
        }
      };

      ws.onclose = () => {
        this.ws = null;
        if (!this.started) return;
        const delay = this.backoffMs;
        this.backoffMs = Math.min(this.backoffMs * 2, 30_000);
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      /* ignore */
    }
  }

  stop() {
    this.started = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
  }
}

export const realtimeWs = new RealtimeClient();

export function onWsInvalidate(
  scopes: WsEntityScope[],
  callback: () => void,
  debounceMs = 250,
): () => void {
  if (typeof window === "undefined") return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<{ scopes?: WsEntityScope[] }>).detail;
    const incoming = detail?.scopes ?? ["all"];
    const matches =
      incoming.includes("all") || incoming.some((s) => scopes.includes(s));
    if (!matches) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      callback();
    }, debounceMs);
  };
  window.addEventListener(WS_INVALIDATE_EVENT, handler);
  return () => {
    if (timer) clearTimeout(timer);
    window.removeEventListener(WS_INVALIDATE_EVENT, handler);
  };
}
