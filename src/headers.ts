/**
 * Security headers for every response of the public site (decision 0018): the static assets get them from the
 * generated `dist/_headers` file, the Worker's own responses from `withSecurityHeaders`.
 * The CSP allows only the site's own origin; inline <style>/<script> blocks are allowed by hash (computed at build).
 */
export function contentSecurityPolicy(styleHashes: string[] = [], scriptHashes: string[] = [], apiOrigins: string[] = []): string {
  const q = (h: string) => `'${h}'`;
  return [
    "default-src 'none'",
    `script-src 'self'${scriptHashes.map((h) => " " + q(h)).join("")}`,
    `style-src 'self'${styleHashes.map((h) => " " + q(h)).join("")}`,
    "img-src 'self'",
    "font-src 'self'",
    // v2 (2026-12-18): the demo video, its poster and captions track are served by the site itself.
    "media-src 'self'",
    // Decision 0020: the /aportar form posts to Luca's API (only when those pages are built).
    `connect-src 'self'${apiOrigins.map((o) => " " + o).join("")}`,
    `form-action 'self'${apiOrigins.map((o) => " " + o).join("")}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function securityHeaders(csp = contentSecurityPolicy()): Record<string, string> {
  return {
    "Content-Security-Policy": csp,
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY",
  };
}

/** Adds every security header the response doesn't carry yet (assets keep the ones `_headers` gave them). */
export function withSecurityHeaders(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(securityHeaders())) if (!out.headers.has(k)) out.headers.set(k, v);
  return out;
}
