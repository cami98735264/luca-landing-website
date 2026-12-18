/**
 * Turns the official bank marks (design/assets/third-party/banks/, the public luca-inventory submodule) into the site's
 * WebP files in public/img/banks. (v2, 2026-12-18: the page shows the app through the demo video, public/video, made by
 * luca-app scripts/site-video, so the rendered design screens are no longer copied here.)
 * Run when the design pin changes: `pnpm images` (needs sharp). The output is committed, so `build` and the tests
 * don't need sharp.
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BANKS } from "./site-data";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const design = join(site, "design");
const outBanks = join(site, "public/img/banks");
mkdirSync(outBanks, { recursive: true });

for (const b of BANKS) {
  if (!b.file) continue;
  await sharp(join(design, "assets/third-party/banks", b.file)).resize({ width: 48, height: 48 }).webp({ quality: 90 }).toFile(join(outBanks, `${b.id}.webp`));
  console.log("bank", b.id);
}
