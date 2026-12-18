/**
 * Refuses to publish while the build still carries draft placeholders (decision 0018): the privacy policy's
 * responsable details ([NIT], address, phone, dates…) and the placeholder D1 id. Run after `LUCA_POLICY_PUBLISH=1` build.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems: string[] = [];
const policy = readFileSync(join(SITE, "dist/privacidad.html"), "utf8");
const found = new Set(policy.match(/\[(?:NOMBRE|NIT|DIRECCI|CIUDAD|TEL|FECHA|CONFIRMAR|URL|X\]|VERIFICAR|CUANDO)[^\]]*\]/g) ?? []);
for (const f of found) problems.push(`privacy policy placeholder ${f}`);
const toml = readFileSync(join(SITE, "wrangler.toml"), "utf8");
if (/database_id = "0{8}-0{4}-0{4}-0{4}-0{12}"/.test(toml)) problems.push("wrangler.toml: luca-site database_id is still the placeholder");
if (problems.length) {
  console.error("Not ready to publish:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("Ready to publish: no placeholders left.");
