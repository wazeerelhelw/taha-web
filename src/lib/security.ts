import { getApiBaseUrl } from "./api/client";

const isDev = process.env["NODE_ENV"] !== "production";

function getApiConnectOrigin(): string {
  try {
    return new URL(getApiBaseUrl()).origin;
  } catch {
    return "";
  }
}

export function buildCsp(): string {
  const apiOrigin = getApiConnectOrigin();
  const scriptSrc = isDev
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";
  const connectSrc = isDev
    ? `'self' ${apiOrigin} https: ws: wss:`.trim()
    : `'self' ${apiOrigin} https:`.trim();

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "frame-src 'self' https://www.openstreetmap.org",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function getSecurityHeaders(isHttps = false): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Security-Policy": buildCsp(),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-DNS-Prefetch-Control": "off",
    "X-Permitted-Cross-Domain-Policies": "none",
  };

  if (isHttps || !isDev) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload";
  }

  return headers;
}

export function applySecurityHeaders(response: Response, request?: Request): Response {
  const isHttps = request ? request.url.startsWith("https://") : false;
  const securityHeaders = getSecurityHeaders(isHttps);

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(securityHeaders)) {
    headers.set(key, value);
  }
  // Prevent caching and search-engine indexing of admin pages
  if (request) {
    try {
      const pathname = new URL(request.url).pathname;
      if (pathname === "/admin" || pathname.startsWith("/admin/")) {
        headers.set("Cache-Control", "no-store, private");
        headers.set("X-Robots-Tag", "noindex, nofollow");
      }
    } catch {
      /* ignore invalid URL */
    }
  }
  // Remove server/framework fingerprinting headers if present
  headers.delete("x-powered-by");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Only allow relative internal redirect paths (blocks open redirects like "//evil.com" or "https://...").
 */
export function isSafeRedirectPath(path: string): boolean {
  if (!path || typeof path !== "string") return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return false;
  try {
    const parsed = new URL(trimmed, "https://localhost");
    return parsed.origin === "https://localhost";
  } catch {
    return false;
  }
}
