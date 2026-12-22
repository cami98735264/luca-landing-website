# Luca public site (`luca.web-projects.app`)

The landing page and its waitlist (v2 2026-12-18: one idea per section; the hero opens an interactive demo generated from the design prototype, with a 50 s video of the real app as its fallback). Design, copy, motion and every claim: `design/docs/site/landing-page.md`; decision `design/docs/decisions/0018-public-site-and-waitlist.md`. **Live since 2026-12-18.** Every push to `main` publishes the site.

This is the public repo of the site (decision 0018, item 7), moved out of the private app repo `luca-app` (`apps/site`). Nothing secret is in any file; the D1 database id is not a secret, and `RATE_LIMIT_SECRET` lives only on the Worker.

## What's here

| Path | What |
| --- | --- |
| `design/` | Git submodule of the **public** design repo `luca-inventory` (tokens, logos, rendered screens, privacy policy, account-deletion page) |
| `web/` | Page CSS, browser scripts (`js/core.ts`; `js/pruebalo.ts` + `js/tell.ts` for `/pruebalo` only), Lucide icon nodes (`icons.json`, ISC) |
| `web/demo/` + `web/js/demo/` | The interactive demo: `recorrido.json` (the guided tour and its voice lines), `publicar.json` (what is left out of the prototype and words it may never show), `voz/` (recordings + `voz.json`), and the player. **Its screens are generated** from `design/screens` by `scripts/demo.ts`; never copy or edit one here |
| `release.json` | Last known app release for the footer (*Luca 0.7.412 · versión de prueba*, decision 0022): **generated** by luca-app's `node scripts/version/release.mjs docs`, never edited by hand. Publication builds ask `GET https://luca.api.web-projects.app/v1/version` first (5 s; `LUCA_VERSION_FETCH=0` skips) and use this file when the API can't answer; plain `pnpm build` and the tests use only this file |
| `vendor/luca-tell.js` | Luca's reader (decision 0011), a **generated** bundle; see its header for the source commit |
| `public/` | Committed static files: Plus Jakarta Sans subsets (OFL, `fonts/OFL.txt`), bank marks made from `design/`, the demo video (`video/`: MP4, WebM, poster, WebVTT captions, one still per step, `video.json`) made by luca-app `scripts/site-video` |
| `scripts/` | `build.ts` (→ `dist/`), `page.ts` (markup), `markdown.ts` (`/privacidad`, `/eliminar-cuenta` and the contribution terms, from `design/docs/launch/`), `site-data.ts` (content data), `images.ts`, `subset-fonts.sh`, `check-publish.ts` |
| `src/` | The Worker: `worker.ts`, `waitlist.ts` (`POST /avisame`), `video.ts` (byte ranges for `/video/*`: static assets ignore `Range`, Safari needs 206), `headers.ts` (CSP and security headers) |
| `migrations/` | D1 `luca-site`: `waitlist(email, created_at, consent_version)` + `rate_limit` |
| `test/` | Vitest: the waitlist endpoint (D1 via `node:sqlite`) and the build (no third-party requests, no storage, CSP hashes, JS budget, claims, no personal data) |

## Commands

```bash
git submodule update --init design
pnpm build                  # → dist/ (+ .build-report.json with JS/CSS sizes)
pnpm test                   # waitlist, build and demo tests
pnpm test:voz               # after pnpm build: the narrator follows the visitor (in Chrome)
pnpm typecheck
pnpm dev                    # build, apply D1 migrations locally, wrangler dev --local
pnpm demo:revisado          # after re-reading the tour against changed screens
pnpm voz --guion            # the narrator's script; see "Demo" below to change the voice
pnpm images                 # after the design pin changes: re-make public/img/banks from design/assets (needs sharp)
# vendor/luca-tell.js is generated in the private luca-app repo (scripts/vendor-site-tell.mjs) and copied here
```

`pnpm run deploy` builds with `LUCA_POLICY_PUBLISH=1` (keeps the responsable's details in `/privacidad`), runs `check-publish` (fails on any policy placeholder or the placeholder D1 id) and only then `wrangler deploy`.

## Deploying

- Done once (2026-12-18): D1 `luca-site` created (id in `wrangler.toml`, migrations applied `--remote`), `RATE_LIMIT_SECRET` set on the Worker, privacy policy published in luca-inventory and pinned in `design/`.
- **Workers Builds** (owner, once, Cloudflare dashboard): Workers & Pages → `luca-site` → Settings → Builds → Connect → GitHub → `cami98735264/luca-landing-website`, branch `main`; build command `pnpm install && pnpm build:publish`, deploy command `npx wrangler deploy`. The D1 binding and the secret stay on the Worker.
- Manual deploy (fallback): `pnpm run deploy` (builds with `LUCA_POLICY_PUBLISH=1`, refuses while placeholders remain).
- After a design change: `git -C design pull origin master`, `pnpm images` if bank marks changed, commit the new `design` pin.
- **Demo** (design `docs/site/landing-page.md` §1; owner review pending). It is rebuilt from `design/` on every build, so it can't be stale against the pin; the build stops if `design/` isn't the pinned commit, a tour step names something that no longer exists, or a state shows a claim the site can't make. After bumping the pin: `pnpm build && pnpm test`; if the test says a tour state changed, re-read its lines in `web/demo/recorrido.json` and run `pnpm demo:revisado`. Not caught: a change made in luca-app without its design.
  - **Voice:** `pnpm voz <folder> --nombre "who speaks" [--modelo "what made it"] --licencia "what lets us publish it"` takes one recording per sentence, named step and number (`aviso-1.wav`, `aviso-2.wav`…; `pnpm voz --guion script.json` writes the list), trims and levels them with ffmpeg and writes `web/demo/voz/`. Put the `guion-voz.json` they were recorded from in the same folder and a recording of an older text is refused. `voz.json` keeps the voice, model, licence and a hash of each text and file. Add `--ia` for a synthetic voice: the demo then shows *Voz generada con IA*. Pauses (`pausa`) and what waits for each sentence on screen (`con`) are in `recorrido.json` and change without recording again. A changed sentence fails the build until it is recorded again. `--provisional` makes a placeholder with edge-tts: git ignores its audio and `check:publish` refuses it. `--sin-voz` publishes the demo without narration.
  - The video is what plays without JavaScript or if the demo can't load: keep it.
- **Demo video** (`public/video/`): real footage of the app, made in the private luca-app repo with `scripts/site-video/` (web export with `?demo=video` → `capture.mjs` → `encode.mjs`, which writes here; see its README). Re-make it when a screen in the video changes; the build fails if a file is missing, a video is over 3 MB, or its steps don't match the page's five steps.
- `PYTHONPATH=<fonttools dir> scripts/subset-fonts.sh` only when font weights or characters change.
