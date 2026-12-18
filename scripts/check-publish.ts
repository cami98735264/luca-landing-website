/**
 * Refuses to publish while the build still carries draft placeholders (decision 0018): the privacy policy's
 * responsable details ([NIT], address, phone, dates…) and the placeholder D1 id; and policy 1.3 without the forms (or the
 * forms without policy 1.3). Run after `LUCA_POLICY_PUBLISH=1` build.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems: string[] = [];
const policy = readFileSync(join(SITE, "dist/privacidad.html"), "utf8");
const found = new Set(policy.match(/\[(?:NOMBRE|NIT|DIRECCI|CIUDAD|TEL|FECHA|CONFIRMAR|URL|X\]|VERIFICAR|CUANDO)[^\]]*\]/g) ?? []);
for (const f of found) problems.push(`privacy policy placeholder ${f}`);
// Decision 0020 §8 (owner, 2026-12-18): policy 1.3 and the forms go live together. A policy that links /aportar or
// /ideas needs those pages built (CONTRIBUTIONS_LIVE in scripts/site-data.ts), and the other way round.
const linksForms = /href="https:\/\/luca\.web-projects\.app\/(aportar|ideas)/.test(policy);
const formsBuilt = existsSync(join(SITE, "dist/aportar.html")) || existsSync(join(SITE, "dist/ideas.html"));
if (linksForms && !formsBuilt) problems.push("the privacy policy links /aportar or /ideas but CONTRIBUTIONS_LIVE is off: turn it on with policy 1.3");
if (formsBuilt && !linksForms) problems.push("/aportar or /ideas is built but the privacy policy doesn't cover it yet (policy 1.3)");
const toml = readFileSync(join(SITE, "wrangler.toml"), "utf8");
if (/database_id = "0{8}-0{4}-0{4}-0{4}-0{12}"/.test(toml)) problems.push("wrangler.toml: luca-site database_id is still the placeholder");
if (problems.length) {
  console.error("Not ready to publish:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("Ready to publish: no placeholders left.");
