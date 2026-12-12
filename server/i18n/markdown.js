// Markdown mirrors for localized pages: the English Markdown, line by line, through the same segment
// catalog. Inline links, bold, italics and code become <gN> tags, so a sentence that is a link in
// HTML and in Markdown shares one catalog key. Table cells are separate segments.
const { localizeHref, localizedPath } = require("./config");
const { lookup, recordMiss } = require("./catalog");
const { buildSegment, formatArg, parseTemplate, tokenize } = require("./segments");

/** Inline Markdown → parts + tag table. */
function inlineParts(text) {
  const tags = [];
  const parts = [];
  let buf = "";
  const flush = () => {
    if (buf) parts.push(...tokenize(buf));
    buf = "";
  };
  let i = 0;
  const findClose = (marker, from) => text.indexOf(marker, from);
  const pushTag = (tag, inner) => {
    flush();
    const g = tags.length;
    tags.push(tag);
    parts.push({ kind: "open", g });
    if (inner != null) {
      const nested = inlineParts(inner);
      // Re-number nested tags after this one.
      const offset = tags.length;
      nested.tags.forEach((t) => tags.push(t));
      for (const p of nested.parts) {
        if (p.kind === "open" || p.kind === "close") parts.push({ kind: p.kind, g: p.g + offset });
        else parts.push(p);
      }
    }
    parts.push({ kind: "close", g });
  };
  while (i < text.length) {
    const rest = text.slice(i);
    const link = rest.match(/^\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)/);
    if (link) {
      pushTag({ kind: "link", url: link[2] }, link[1]);
      i += link[0].length;
      continue;
    }
    if (rest.startsWith("**")) {
      const end = findClose("**", i + 2);
      if (end > i + 2) {
        pushTag({ kind: "strong" }, text.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }
    if (rest[0] === "`") {
      const end = findClose("`", i + 1);
      if (end > i) {
        pushTag({ kind: "code", text: text.slice(i, end + 1) }, null);
        i = end + 1;
        continue;
      }
    }
    if (rest[0] === "_" && !/\w/.test(text[i - 1] || "")) {
      const m = rest.match(/^_([^_]+)_(?!\w)/);
      if (m) {
        pushTag({ kind: "em" }, m[1]);
        i += m[0].length;
        continue;
      }
    }
    buf += rest[0];
    i += 1;
  }
  flush();
  return { tags, parts };
}

/** A line that is entirely one emphasis, bold or link wrapper: translate the inside (same key as the HTML). */
function unwrap(text) {
  let m = text.match(/^_([^_]+)_$/);
  if (m) return { inner: m[1], wrap: (s) => `_${s}_` };
  m = text.match(/^\*\*((?:(?!\*\*).)+)\*\*$/);
  if (m) return { inner: m[1], wrap: (s) => `**${s}**` };
  m = text.match(/^\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)$/);
  if (m) return { inner: m[1], wrap: (s, locale) => `[${s}](${m[2].startsWith("/") ? localizeHref(m[2], locale) : m[2]})` };
  return null;
}

function renderInline(text, locale, ctx) {
  const wrapped = unwrap(text.trim());
  if (wrapped && /\p{L}/u.test(wrapped.inner)) return wrapped.wrap(renderInline(wrapped.inner, locale, ctx), locale);
  if (!/\p{L}/u.test(text)) {
    return tokenize(text).map((p) => (p.kind === "text" ? p.s : formatArg(p.arg, locale))).join("");
  }
  const { tags, parts } = inlineParts(text);
  const segment = buildSegment(parts);
  const template = segment.hasWords ? lookup(locale, segment.key) : segment.key;
  if (template == null) {
    recordMiss({ locale, key: segment.key, example: text, path: ctx.path, where: "markdown" });
    return text;
  }
  const lead = /^\s/.test(text) ? " " : "";
  const trail = /\s$/.test(text) ? " " : "";
  const render = (nodes) =>
    nodes
      .map((node) => {
        if (node.kind === "text") return node.s;
        if (node.kind === "arg") {
          const arg = segment.args[node.name];
          return arg ? formatArg(arg, locale) : "";
        }
        const tag = tags[node.g];
        const inner = render(node.children);
        if (!tag) return inner;
        if (tag.kind === "link") return `[${inner}](${tag.url.startsWith("/") ? localizeHref(tag.url, locale) : tag.url})`;
        if (tag.kind === "strong") return `**${inner}**`;
        if (tag.kind === "em") return `_${inner}_`;
        if (tag.kind === "code") return tag.text;
        return inner;
      })
      .join("");
  return `${lead}${render(parseTemplate(template))}${trail}`;
}

function localizeMarkdown(markdown, { locale, path, site }) {
  const ctx = { path };
  const english = `${site}${path === "/" ? "/" : path}`;
  const own = `${site}${localizedPath(path, locale)}`;
  const lines = String(markdown).split("\n");
  const out = lines.map((line) => {
    if (!line.trim() || /^\s*\|?\s*:?-{3,}/.test(line) || /^-{3,}$/.test(line.trim())) return line;
    if (/^\s*\|/.test(line)) {
      const cells = line.split(/(?<!\\)\|/);
      return cells.map((cell, i) => (i === 0 || i === cells.length - 1 || !cell.trim() ? cell : ` ${renderInline(cell.trim(), locale, ctx)} `)).join("|");
    }
    const m = line.match(/^(\s*(?:#{1,6} |> |[-*] |\d+\. )?)(.*)$/);
    const meta = m[2].match(/^(Canonical|By|Published|Updated|Source|Sources): (.*)$/);
    if (meta && /^(Canonical)$/.test(meta[1])) return `${m[1]}${renderInline(`${meta[1]}:`, locale, ctx)} ${meta[2]}`;
    return `${m[1]}${renderInline(m[2], locale, ctx)}`;
  });
  return out
    .join("\n")
    .split(english + ")").join(own + ")")
    .replace(new RegExp(`${english.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[\\s_])`, "gm"), own);
}

module.exports = { localizeMarkdown, inlineParts };
