/**
 * Turns the rendered design screens (design/screens/<path>/states/*.png, the public luca-inventory submodule) and the
 * official bank marks (design/assets/third-party/banks/) into the site's AVIF/WebP files in public/img.
 * Run when the design pin changes: `pnpm images` (needs sharp). The output is committed, so `build` and the tests
 * don't need sharp.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BANKS, SCHEMES, SHOTS } from "./site-data";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const design = join(site, "design");
const outShots = join(site, "public/img/shots");
const outBanks = join(site, "public/img/banks");
mkdirSync(outShots, { recursive: true });
mkdirSync(outBanks, { recursive: true });

/** Phone viewport of the mockups: 390 × 844 CSS px, rendered at 2×. */
const CROP = { left: 0, top: 0, width: 780, height: 1688 };
const WIDTH = 600;

async function shot(src: string, name: string) {
  const base = sharp(join(design, "screens", src)).extract(CROP).resize({ width: WIDTH });
  await base.clone().avif({ quality: 52, effort: 6 }).toFile(join(outShots, `${name}.avif`));
  await base.clone().webp({ quality: 76, effort: 6 }).toFile(join(outShots, `${name}.webp`));
  console.log("shot", name);
}

for (const s of SHOTS) {
  if (s.id === "inicio") {
    for (const scheme of SCHEMES) {
      await shot(`${s.path}/states/${s.state}@${scheme.id}.png`, `inicio-${scheme.id}-light`);
      await shot(`${s.path}/states/${s.state}@${scheme.id}.dark.png`, `inicio-${scheme.id}-dark`);
    }
  } else {
    await shot(`${s.path}/states/${s.state}.png`, `${s.id}-light`);
    await shot(`${s.path}/states/${s.state}@dark.png`, `${s.id}-dark`);
  }
}
for (const b of BANKS) {
  if (!b.file) continue;
  await sharp(join(design, "assets/third-party/banks", b.file)).resize({ width: 48, height: 48 }).webp({ quality: 90 }).toFile(join(outBanks, `${b.id}.webp`));
  console.log("bank", b.id);
}
const meta = await sharp(join(outShots, "movimientos-light.webp")).metadata();
writeFileSync(join(site, "public/img/shots/size.json"), JSON.stringify({ width: meta.width, height: meta.height }) + "\n");
console.log("size", meta.width, meta.height);
