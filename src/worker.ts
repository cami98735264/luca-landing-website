/**
 * Worker of the public site. Static assets (dist/) are served by Cloudflare before this code runs; the Worker only
 * sees requests with no matching asset: the waitlist (`/avisame`) and real 404s, plus `/video/*` (run_worker_first) for
 * byte ranges (src/video.ts).
 */
import { withSecurityHeaders } from "./headers";
import { handleCount, handleWaitlist, type WaitlistEnv } from "./waitlist";
import { serveVideo } from "./video";

export type Env = WaitlistEnv & { ASSETS: Fetcher };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/avisame/cuantos") return withSecurityHeaders(await handleCount(req, env));
    if (url.pathname === "/avisame" || url.pathname === "/avisame/") return withSecurityHeaders(await handleWaitlist(req, env));
    if (url.pathname.startsWith("/video/")) return withSecurityHeaders(await serveVideo(req, env.ASSETS));
    return withSecurityHeaders(await env.ASSETS.fetch(req));
  },
} satisfies ExportedHandler<Env>;
