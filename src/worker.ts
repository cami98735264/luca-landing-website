/**
 * Worker of the public site. Static assets (dist/) are served by Cloudflare before this code runs; the Worker only
 * sees requests with no matching asset: the waitlist (`/avisame`) and real 404s.
 */
import { withSecurityHeaders } from "./headers";
import { handleCount, handleWaitlist, type WaitlistEnv } from "./waitlist";

export type Env = WaitlistEnv & { ASSETS: Fetcher };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/avisame/cuantos") return withSecurityHeaders(await handleCount(req, env));
    if (url.pathname === "/avisame" || url.pathname === "/avisame/") return withSecurityHeaders(await handleWaitlist(req, env));
    return withSecurityHeaders(await env.ASSETS.fetch(req));
  },
} satisfies ExportedHandler<Env>;
