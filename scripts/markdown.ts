/**
 * Minimal Markdown → HTML for the privacy-policy draft (design/docs/launch/politica-de-privacidad.md): headings,
 * paragraphs, one level of nested lists, tables, blockquotes, rules, bold, italics, inline code and links.
 * The draft's internal review note (an HTML comment) is dropped, and the responsable's name is replaced by a
 * placeholder: personal details are inserted only at publication (decision 0018).
 */
export const NAME_PLACEHOLDER = "[NOMBRE DEL RESPONSABLE]";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(s: string): string {
  const links: string[] = [];
  let out = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, u: string) => {
    links.push(`<a href="${u.replace(/"/g, "%22")}">${inlineText(t)}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });
  out = inlineText(out);
  out = out.replace(/(^|[\s(])((?:https?:\/\/)[^\s<)]+[^\s<).,;:])/g, (_, pre: string, u: string) => `${pre}<a href="${u}">${u}</a>`);
  out = out.replace(/([\w.+-]+@luca\.web-projects\.app)/g, '<a href="mailto:$1">$1</a>');
  return out.replace(/\u0000(\d+)\u0000/g, (_, i: string) => links[Number(i)]!);
}
function inlineText(s: string): string {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/<!--[\s\S]*?-->/g, "").replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let tables = 0;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { const n = h[1]!.length; out.push(`<h${n}>${inline(h[2]!)}</h${n}>`); i++; continue; }
    if (/^---+\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i]!.startsWith(">")) buf.push(lines[i++]!.replace(/^>\s?/, ""));
      out.push(`<blockquote><p>${inline(buf.join(" "))}</p></blockquote>`);
      continue;
    }
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith("|")) {
        const cells = lines[i++]!.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "")) continue;
        rows.push(cells);
      }
      const [head, ...body] = rows;
      const headEmpty = head!.every((c) => !c);
      out.push(`<div class="table" role="region" tabindex="0" aria-label="Tabla ${++tables}"><table>${headEmpty ? "" : `<thead><tr>${head!.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead>`}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
    if (li.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: { text: string; children: string[]; childOrdered: boolean }[] = [];
      while (i < lines.length && li.test(lines[i]!)) {
        const m = li.exec(lines[i]!)!;
        if (m[1]!.length >= 2 && items.length) {
          items[items.length - 1]!.children.push(m[3]!);
          items[items.length - 1]!.childOrdered = /\d/.test(m[2]!);
        } else items.push({ text: m[3]!, children: [], childOrdered: false });
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !li.test(lines[i]!)) items[items.length - 1]!.text += " " + lines[i++]!.trim();
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((it) => `<li>${inline(it.text)}${it.children.length ? `<${it.childOrdered ? "ol" : "ul"}>${it.children.map((c) => `<li>${inline(c)}</li>`).join("")}</${it.childOrdered ? "ol" : "ul"}>` : ""}</li>`).join("")}</${tag}>`);
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{1,4}\s|>|\||---+\s*$|\s*([-*]|\d+\.)\s)/.test(lines[i]!)) buf.push(lines[i++]!.trim());
    out.push(`<p>${inline(buf.join(" "))}</p>`);
  }
  return out.join("\n");
}

/** The responsable's name as written in the draft's table (never hard-coded here: this repo is public). */
export function responsableName(md: string): string | null {
  const m = /\|\s*Nombre \(persona natural[^|]*\|\s*([^|[\]]+?)\s*\|/.exec(md);
  return m ? m[1]!.trim() : null;
}

/**
 * keepName = publication build (LUCA_POLICY_PUBLISH=1, owner's OK): the responsable's name stays, as Ley 1581 asks.
 * Default (every other build, previews, tests): the name becomes a placeholder.
 */
export function privacyHtml(md: string, keepName = false): string {
  const name = responsableName(md);
  let src = md;
  if (name && !keepName) src = src.split(name).join(NAME_PLACEHOLDER);
  return markdownToHtml(src);
}
