# Luca public site (`luca.web-projects.app`)

The landing page "El punto" and its waitlist. Design, copy, motion and every claim: `design/docs/site/landing-page.md`; decision `design/docs/decisions/0018-public-site-and-waitlist.md`. **Live since 2026-12-18.** Every push to `main` deploys through Cloudflare Workers Builds once the owner links this repo (until then the agent deploys with `pnpm run deploy`).

This is the public repo of the site (decision 0018, item 7), moved out of the private app repo `luca-app` (`apps/site`). Nothing secret is in any file; the D1 database id is not a secret, and `RATE_LIMIT_SECRET` lives only on the Worker.

## What's here

| Path | What |
| --- | --- |
| `design/` | Git submodule of the **public** design repo `luca-inventory` (tokens, logos, rendered screens, privacy-policy draft) |
| `web/` | Page CSS, browser scripts (`js/core.ts`, `js/tell.ts`), Lucide icon nodes (`icons.json`, ISC) |
| `release.json` | Last known app release for the footer (*Luca 0.7.412 · versión de prueba*, decision 0022): **generated** by luca-app's `node scripts/version/release.mjs docs`, never edited by hand. Publication builds ask `GET https://luca.api.web-projects.app/v1/version` first (5 s; `LUCA_VERSION_FETCH=0` skips) and use this file when the API can't answer; plain `pnpm build` and the tests use only this file |
| `vendor/luca-tell.js` | Luca's reader (decision 0011), a **generated** bundle; see its header for the source commit |
| `public/` | Committed static files: Plus Jakarta Sans subsets (OFL, `fonts/OFL.txt`), images made from `design/` |
| `scripts/` | `build.ts` (→ `dist/`), `page.ts` (markup), `markdown.ts` (privacy page), `site-data.ts` (content data), `images.ts`, `subset-fonts.sh`, `check-publish.ts` |
| `src/` | The Worker: `worker.ts`, `waitlist.ts` (`POST /avisame`), `headers.ts` (CSP and security headers) |
| `migrations/` | D1 `luca-site`: `waitlist(email, created_at, consent_version)` + `rate_limit` |
| `test/` | Vitest: the waitlist endpoint (D1 via `node:sqlite`) and the build (no third-party requests, no storage, CSP hashes, JS budget, claims, no personal data) |

## Commands

```bash
git submodule update --init design
pnpm build                  # → dist/ (+ .build-report.json with JS/CSS sizes)
pnpm test                   # waitlist + build tests
pnpm typecheck
pnpm dev                    # build, apply D1 migrations locally, wrangler dev --local
pnpm images                 # after the design pin changes: re-make public/img from design/screens (needs sharp)
# vendor/luca-tell.js is generated in the private luca-app repo (scripts/vendor-site-tell.mjs) and copied here
```

`pnpm run deploy` builds with `LUCA_POLICY_PUBLISH=1` (keeps the responsable's details in `/privacidad`), runs `check-publish` (fails on any policy placeholder or the placeholder D1 id) and only then `wrangler deploy`.

## Deploying

- Done once (2026-12-18): D1 `luca-site` created (id in `wrangler.toml`, migrations applied `--remote`), `RATE_LIMIT_SECRET` set on the Worker, privacy policy published in luca-inventory and pinned in `design/`.
- **Workers Builds** (owner, once, Cloudflare dashboard): Workers & Pages → `luca-site` → Settings → Builds → Connect → GitHub → `cami98735264/luca-landing-website`, branch `main`; build command `pnpm install && pnpm build:publish`, deploy command `npx wrangler deploy`. The D1 binding and the secret stay on the Worker.
- Manual deploy (fallback): `pnpm run deploy` (builds with `LUCA_POLICY_PUBLISH=1`, refuses while placeholders remain).
- After a design change: `git -C design pull origin master`, `pnpm images` if screens changed, commit the new `design` pin.
- `PYTHONPATH=<fonttools dir> scripts/subset-fonts.sh` only when font weights or characters change.
