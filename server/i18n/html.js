// Minimal HTML tree for the server's own string renderers: parse, walk, serialize. Not a general
// HTML5 parser; it handles what these renderers emit (well-formed markup, void elements, raw-text
// script/style, comments, doctype) and round-trips unchanged nodes byte for byte.

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const RAW = new Set(["script", "style", "textarea"]);

function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&rarr;/g, "→")
    .replace(/&hellip;/g, "…")
    .replace(/&times;/g, "×")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function escapeTextNode(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseAttrs(src) {
  const attrs = [];
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const value = m[2] ?? m[3] ?? m[4];
    attrs.push({ name: m[1].toLowerCase(), value: value == null ? null : decodeEntities(value) });
  }
  return attrs;
}

/** Parse into { type: "root", children }. Element: { type: "el", tag, attrs, children, raw, dirty }. */
function parseHtml(html) {
  const root = { type: "root", children: [] };
  const stack = [root];
  const top = () => stack[stack.length - 1];
  let i = 0;
  while (i < html.length) {
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      const stop = end < 0 ? html.length : end + 3;
      top().children.push({ type: "raw", raw: html.slice(i, stop) });
      i = stop;
      continue;
    }
    if (html.startsWith("<!", i)) {
      const end = html.indexOf(">", i);
      top().children.push({ type: "raw", raw: html.slice(i, end + 1) });
      i = end + 1;
      continue;
    }
    const close = /^<\/([a-zA-Z][\w-]*)\s*>/.exec(html.slice(i, i + 64));
    if (close) {
      const tag = close[1].toLowerCase();
      const at = stack.map((n) => n.tag).lastIndexOf(tag);
      if (at > 0) stack.length = at;
      i += close[0].length;
      continue;
    }
    const open = /^<([a-zA-Z][\w-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/.exec(html.slice(i));
    if (open) {
      const tag = open[1].toLowerCase();
      const el = { type: "el", tag, attrs: parseAttrs(open[2]), children: [], raw: open[0], dirty: false, selfClose: Boolean(open[3]) };
      top().children.push(el);
      i += open[0].length;
      if (VOID.has(tag) || el.selfClose) continue;
      if (RAW.has(tag)) {
        const end = html.toLowerCase().indexOf(`</${tag}`, i);
        const stop = end < 0 ? html.length : end;
        el.rawText = html.slice(i, stop);
        const after = html.indexOf(">", stop);
        i = after < 0 ? html.length : after + 1;
        continue;
      }
      stack.push(el);
      continue;
    }
    const next = html.indexOf("<", i + 1);
    const stop = next < 0 ? html.length : next;
    top().children.push({ type: "text", text: decodeEntities(html.slice(i, stop)), raw: html.slice(i, stop) });
    i = stop;
  }
  return root;
}

function getAttr(el, name) {
  const found = el.attrs.find((a) => a.name === name);
  return found ? found.value : undefined;
}

function setAttr(el, name, value) {
  const found = el.attrs.find((a) => a.name === name);
  if (found) found.value = value;
  else el.attrs.push({ name, value });
  el.dirty = true;
}

function openTag(el) {
  if (!el.dirty && el.raw) return el.raw;
  const attrs = el.attrs.map((a) => (a.value == null ? ` ${a.name}` : ` ${a.name}="${escapeHtml(a.value)}"`)).join("");
  return `<${el.tag}${attrs}${el.selfClose ? " /" : ""}>`;
}

function serialize(node) {
  if (node.type === "root") return node.children.map(serialize).join("");
  if (node.type === "raw") return node.raw;
  if (node.type === "text") return node.raw != null ? node.raw : escapeTextNode(node.text);
  if (node.tag === "#frag") return node.children.map(serialize).join("");
  const open = openTag(node);
  if (VOID.has(node.tag) || node.selfClose) return open;
  if (node.rawText != null) return `${open}${node.rawText}</${node.tag}>`;
  return `${open}${node.children.map(serialize).join("")}</${node.tag}>`;
}

function textOf(node) {
  if (node.type === "text") return node.text;
  if (node.type === "el") return node.rawText != null ? "" : node.children.map(textOf).join("");
  if (node.type === "root") return node.children.map(textOf).join("");
  return "";
}

function walkElements(node, fn) {
  if (node.type === "el" || node.type === "root") {
    if (node.type === "el") fn(node);
    for (const child of node.children || []) walkElements(child, fn);
  }
}

function findAll(node, pred) {
  const out = [];
  walkElements(node, (el) => {
    if (pred(el)) out.push(el);
  });
  return out;
}

function el(tag, attrs = {}, children = []) {
  return {
    type: "el",
    tag,
    attrs: Object.entries(attrs).map(([name, value]) => ({ name, value })),
    children: children.map((c) => (typeof c === "string" ? { type: "text", text: c } : c)),
    dirty: true,
  };
}

module.exports = { parseHtml, serialize, getAttr, setAttr, textOf, walkElements, findAll, el, escapeHtml, decodeEntities, VOID };
