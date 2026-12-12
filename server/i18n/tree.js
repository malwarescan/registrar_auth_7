// Localizes a rendered English HTML tree (port of tld.reviews lib/i18n/tree.tsx to string HTML).
// The English renderer runs unchanged (same records, same numbers); every visible text run and
// text attribute is swapped for the committed translation of its masked key (segments.js). Text in
// data-verbatim or lang="en" elements stays English, with a labelled translation beside it.
const { localizeHref } = require("./config");
const { lookup, quoteTranslation, recordMiss, translatePlain } = require("./catalog");
const { buildSegment, formatArg, parseTemplate, tokenize } = require("./segments");
const { getAttr, setAttr, textOf } = require("./html");
const { t } = require("./messages");

const INLINE_TAGS = new Set(["a", "abbr", "b", "bdi", "bdo", "br", "cite", "code", "data", "dfn", "em", "i", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var", "wbr", "img", "label"]);
const ATOMIC_TAGS = new Set(["code", "kbd", "samp", "img", "br", "wbr", "var", "svg"]);
const SKIP_TAGS = new Set(["script", "style", "pre", "code", "svg", "noscript", "template", "textarea", "head"]);
const TEXT_ATTRS = ["aria-label", "title", "alt", "placeholder"];
const DATA_EXT = /\.(json|jsonl|ndjson|csv|xml|txt|ttl|yaml|pdf|md|rss|png|svg)$/;

const isVerbatim = (n) => n.type === "el" && getAttr(n, "data-verbatim") !== undefined;
const isEnglishMarked = (n) => n.type === "el" && getAttr(n, "lang") === "en";
const isSkipped = (n) => n.type === "el" && (getAttr(n, "translate") === "no" || getAttr(n, "data-i18n-skip") !== undefined);

function significant(children) {
  return children.filter((c) => c.type === "el" || c.type === "text");
}

function isInline(node) {
  if (node.type === "text") return true;
  if (node.type !== "el") return false;
  if (isVerbatim(node) || isEnglishMarked(node)) return true;
  if (!INLINE_TAGS.has(node.tag)) return false;
  if (ATOMIC_TAGS.has(node.tag)) return true;
  return significant(node.children).every(isInline);
}

function isAtomic(node) {
  if (isVerbatim(node) || isEnglishMarked(node) || isSkipped(node)) return true;
  if (ATOMIC_TAGS.has(node.tag)) return true;
  return !node.children.some((c) => c.type === "text" ? /\S/.test(c.text) : c.type === "el");
}

function hasLetters(node) {
  if (node.type === "text") return /\p{L}/u.test(node.text);
  if (node.type !== "el" || isVerbatim(node) || isEnglishMarked(node) || isSkipped(node)) return false;
  if (SKIP_TAGS.has(node.tag)) return false;
  return node.children.some(hasLetters);
}

function translateAttrs(el, ctx) {
  for (const attr of TEXT_ATTRS) {
    const value = getAttr(el, attr);
    if (typeof value === "string" && /\p{L}/u.test(value)) setAttr(el, attr, translatePlain(value, ctx.locale, { path: ctx.path, where: `@${attr}` }).text);
  }
  const href = getAttr(el, "href");
  if (el.tag === "a" && typeof href === "string" && href.startsWith("/") && !href.startsWith("//")) {
    const localized = localizeHref(href, ctx.locale);
    if (localized !== href) setAttr(el, "href", localized);
    else if (!DATA_EXT.test(href.split(/[?#]/)[0]) && !href.startsWith("/api/") && getAttr(el, "hreflang") === undefined) setAttr(el, "hreflang", "en");
  }
  const copy = getAttr(el, "data-copy-md");
  if (typeof copy === "string" && copy.startsWith("/")) setAttr(el, "data-copy-md", localizeHref(copy, ctx.locale));
}

function shallowClone(el) {
  return { ...el, attrs: el.attrs.map((a) => ({ ...a })), dirty: el.dirty };
}

function textNode(s) {
  return { type: "text", text: s };
}

function verbatimNote(el, ctx) {
  const english = shallowClone(el);
  if (getAttr(english, "lang") !== "en") setAttr(english, "lang", "en");
  const text = textOf(el).replace(/\s+/g, " ").trim();
  if (!/\p{L}/u.test(text)) return [english];
  const result = translatePlain(text, ctx.locale, { path: ctx.path, where: "verbatim" });
  const note = { type: "el", tag: "span", attrs: [{ name: "class", value: "i18n-translation" }, { name: "data-i18n-translation", value: "" }], children: [textNode(`(${t(ctx.locale, "i18n.translationLabel")} ${result.text})`)], dirty: true };
  return [english, textNode(" "), note];
}

function mergeText(nodes) {
  const out = [];
  for (const node of nodes) {
    const prev = out[out.length - 1];
    if (node.type === "text" && prev && prev.type === "text") out[out.length - 1] = textNode(prev.text + node.text);
    else out.push(node);
  }
  return out;
}

function formatBare(text, ctx) {
  const parts = tokenize(text);
  if (!parts.some((part) => part.kind === "arg")) return text;
  return parts.map((part) => (part.kind === "text" ? part.s : part.kind === "arg" ? formatArg(part.arg, ctx.locale) : "")).join("");
}

/** Translate a run of inline nodes as one segment. */
function translateRun(run, ctx) {
  if (!run.some(hasLetters)) {
    return run.map((node) => (node.type === "text" ? textNode(formatBare(node.text, ctx)) : translateNode(node, ctx)));
  }
  const tags = [];
  const parts = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.type === "text") parts.push(...tokenize(node.text));
      else if (node.type === "el") {
        const g = tags.length;
        tags.push(node);
        parts.push({ kind: "open", g });
        if (!isAtomic(node)) walk(mergeText(significant(node.children)));
        parts.push({ kind: "close", g });
      }
    }
  };
  walk(mergeText(run));
  const segment = buildSegment(parts);
  const first = run[0];
  const last = run[run.length - 1];
  const leading = first.type === "text" && /^\s/.test(first.text) ? " " : "";
  const trailing = last.type === "text" && /\s$/.test(last.text) ? " " : "";
  const template = segment.hasWords ? lookup(ctx.locale, segment.key) : segment.key;
  if (template == null) {
    recordMiss({ locale: ctx.locale, key: segment.key, example: run.map(textOf).join("").replace(/\s+/g, " ").trim(), path: ctx.path, where: "html" });
    const wrapper = { type: "el", tag: "span", attrs: [{ name: "lang", value: "en" }, { name: "data-i18n-missing", value: "" }], children: run, dirty: true };
    return [textNode(leading), wrapper, textNode(trailing)];
  }
  const render = (nodes) =>
    nodes.flatMap((node) => {
      if (node.kind === "text") return [textNode(node.s)];
      if (node.kind === "arg") {
        const arg = segment.args[node.name];
        if (arg && arg.type === "q") {
          return [
            { type: "el", tag: "span", attrs: [{ name: "lang", value: "en" }, { name: "data-verbatim", value: "quote" }], children: [textNode(arg.raw)], dirty: true },
            textNode(" "),
            { type: "el", tag: "span", attrs: [{ name: "class", value: "i18n-translation" }, { name: "data-i18n-translation", value: "" }], children: [textNode(quoteTranslation(arg.inner, ctx.locale, { path: ctx.path, where: "html" }))], dirty: true },
          ];
        }
        return [textNode(arg ? formatArg(arg, ctx.locale) : "")];
      }
      const el = tags[node.g];
      if (!el) return render(node.children);
      if (isVerbatim(el)) return verbatimNote(el, ctx);
      const copy = shallowClone(el);
      translateAttrs(copy, ctx);
      if (isAtomic(el)) return [copy];
      copy.children = render(node.children);
      return [copy];
    });
  return [textNode(leading), ...render(parseTemplate(template)), textNode(trailing)].filter((n) => !(n.type === "text" && n.text === ""));
}

function translateChildren(children, ctx) {
  const out = [];
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const directText = run.some((node) => node.type === "text" && /\p{L}/u.test(node.text));
    if (directText) out.push(...translateRun(run, ctx));
    else {
      for (const node of run) {
        if (node.type === "text") out.push(textNode(formatBare(node.text, ctx)));
        else if (isVerbatim(node)) out.push(...verbatimNote(node, ctx));
        else if (isAtomic(node)) {
          const copy = shallowClone(node);
          translateAttrs(copy, ctx);
          out.push(copy);
        } else out.push(translateNode(node, ctx));
      }
    }
    run = [];
  };
  for (const node of children) {
    if (node.type === "raw") {
      // Comments sit between inline nodes without splitting the sentence.
      if (run.length) continue;
      out.push(node);
      continue;
    }
    if (isInline(node)) run.push(node);
    else {
      flush();
      out.push(translateNode(node, ctx));
    }
  }
  flush();
  return out;
}

function translateNode(node, ctx) {
  if (node.type === "text") return translateRun([node], ctx)[0] ? { type: "el", tag: "#frag", children: translateRun([node], ctx) } : node;
  if (node.type !== "el") return node;
  if (isVerbatim(node)) return { type: "el", tag: "#frag", children: verbatimNote(node, ctx) };
  if (isEnglishMarked(node)) return node;
  if (SKIP_TAGS.has(node.tag) || isSkipped(node)) return node;
  const copy = shallowClone(node);
  translateAttrs(copy, ctx);
  if (node.rawText != null) return copy;
  copy.children = translateChildren(node.children, ctx);
  return copy;
}

module.exports = { translateNode, translateChildren };
