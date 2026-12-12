// Head, body and chrome for the hreflang cluster. Localized pages: html lang, translated title/meta/
// alt/JSON-LD/body, self-canonical, full reciprocal hreflang (self + x-default → English), og:locale,
// footer note, language links and the suggestion banner. English pages with translations get the same
// hreflang set, og:locale:alternate, workTranslation in JSON-LD, language links and the banner.
const { LOCALES, LOCALE_INFO, enabledLocales, hreflangMap, localizedPath, markdownPathFor } = require("./config");
const { translatePlain } = require("./catalog");
const { addWorkTranslations, localizeJsonLd } = require("./jsonld");
const { parseHtml, serialize, getAttr, setAttr, findAll, el, escapeHtml } = require("./html");
const { translateNode } = require("./tree");
const { LANGUAGE_IN_TEXT, MESSAGES, t } = require("./messages");

/** Search engines show about 155 characters of a description. */
const META_DESCRIPTION_MAX = 155;

function fitDescription(text, max = META_DESCRIPTION_MAX) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sentences = clean.split(/(?<=[^\d\s][.!?])\s+(?=[\p{Lu}¿¡])/u);
  let out = "";
  for (const sentence of sentences) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–—-]+$/, "")}…`;
}

const absolute = (site, p) => `${site}${p}`;

function hreflangLinks(path, site) {
  const map = hreflangMap(path);
  if (!map) return [];
  return Object.entries(map).map(([lang, href]) => el("link", { rel: "alternate", hreflang: lang, href: absolute(site, href) }));
}

function insertBefore(parent, ref, nodes) {
  const at = ref ? parent.children.indexOf(ref) : parent.children.length;
  const spaced = nodes.flatMap((n) => [{ type: "text", text: "\n    " }, n]);
  parent.children.splice(at < 0 ? parent.children.length : at, 0, ...spaced);
}

function headOf(root) {
  return findAll(root, (n) => n.tag === "head")[0];
}

function bodyOf(root) {
  return findAll(root, (n) => n.tag === "body")[0];
}

/** Links to every language version of this page, plus the footer note on localized pages. */
function languageLinks(path, current) {
  const map = hreflangMap(path);
  const items = ["en", ...enabledLocales(path)].map((locale) => {
    const href = locale === "en" ? map.en : map[LOCALE_INFO[locale].hreflang];
    const attrs = { href, hreflang: LOCALE_INFO[locale].hreflang, lang: LOCALE_INFO[locale].htmlLang };
    if (locale === current) attrs["aria-current"] = "true";
    return el("a", attrs, [LOCALE_INFO[locale].name]);
  });
  const children = [`${t(current, "i18n.languages")}: `];
  items.forEach((item, i) => {
    if (i) children.push(" · ");
    children.push(item);
  });
  return el("p", { class: "i18n-languages", "data-language-links": "" }, children);
}

const BANNER_STYLE = `.i18n-banner{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:50;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;width:min(92%,34rem);box-sizing:border-box;padding:10px 14px;background:#fff;border:1px solid #d1d5db;border-radius:10px;box-shadow:0 12px 30px -16px rgba(0,0,0,.45);font:14px/1.5 Inter,-apple-system,sans-serif;color:#111827}.i18n-banner a{color:#0044ff;font-weight:600}.i18n-banner button{margin-left:auto;font:inherit;background:none;border:0;cursor:pointer;color:#6b7280}.i18n-languages a[aria-current]{font-weight:600}`;

/**
 * Client-side language suggestion: shown after load when the browser prefers another language that
 * this page has an hreflang alternate for. Never redirects; dismissible; remembered in localStorage.
 * The server HTML (what crawlers get) contains no banner.
 */
function bannerScript() {
  const messages = {};
  for (const locale of ["en", ...LOCALES]) {
    messages[LOCALE_INFO[locale].hreflang.toLowerCase()] = {
      text: t(locale, "banner.text", { language: LANGUAGE_IN_TEXT[locale] }),
      open: t(locale, "banner.open", { language: LANGUAGE_IN_TEXT[locale] }),
      close: t(locale, "banner.dismiss"),
      lang: LOCALE_INFO[locale].htmlLang,
    };
  }
  const js = `(function(){try{if(localStorage.getItem("us:language-banner-dismissed"))return}catch(e){return}var M=${JSON.stringify(messages)};var cur=(document.documentElement.lang||"en").toLowerCase();var alt={};document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(function(l){alt[l.hreflang.toLowerCase()]=l.href});var prefs=navigator.languages||[navigator.language];for(var i=0;i<prefs.length;i++){var p=String(prefs[i]||"").toLowerCase();var code=null;for(var k in M){if(p===k||p.split("-")[0]===k.split("-")[0]){code=k;break}}if(!code)continue;if(code===cur||code.split("-")[0]===cur.split("-")[0])return;if(!alt[code])return;var m=M[code];var d=document.createElement("div");d.className="i18n-banner";d.setAttribute("role","region");d.setAttribute("lang",m.lang);d.setAttribute("aria-label",m.text);d.setAttribute("data-language-banner","");var s=document.createElement("span");s.textContent=m.text;var a=document.createElement("a");a.href=alt[code];a.hreflang=m.lang;a.textContent=m.open;var b=document.createElement("button");b.type="button";b.textContent="\\u00d7";b.setAttribute("aria-label",m.close);b.onclick=function(){try{localStorage.setItem("us:language-banner-dismissed","1")}catch(e){}d.remove()};d.appendChild(s);d.appendChild(a);d.appendChild(b);document.body.appendChild(d);return}})();`;
  return { type: "raw", raw: `<style>${BANNER_STYLE}</style>\n    <script>${js}</script>` };
}

function addChrome(root, path, locale) {
  const body = bodyOf(root);
  if (!body) return;
  const footers = findAll(body, (n) => n.tag === "footer" && /site-footer/.test(getAttr(n, "class") || ""));
  const footer = footers[footers.length - 1];
  const nodes = [];
  if (locale !== "en") {
    nodes.push(el("p", { class: "i18n-note", "data-i18n-disclosure": "", "data-review-status": "ai-editorial-review" }, [
      t(locale, "i18n.footerNote"),
      " ",
      el("a", { href: path, hreflang: "en" }, [t(locale, "i18n.readEnglish")]),
      ".",
    ]));
  }
  nodes.push(languageLinks(path, locale));
  if (footer) insertBefore(footer, null, nodes);
  else insertBefore(body, null, [el("footer", { class: "site-footer" }, nodes)]);
  insertBefore(body, null, [bannerScript()]);
}

function cleanAttrs(node) {
  if (node.type !== "el") return;
  node.attrs = node.attrs.filter((a) => a.value !== undefined);
  for (const child of node.children || []) cleanAttrs(child);
}

function jsonLdScripts(root) {
  return findAll(root, (n) => n.tag === "script" && getAttr(n, "type") === "application/ld+json");
}

function writeJson(script, data) {
  script.rawText = JSON.stringify(data).replace(/<\/script/gi, "<\\/script");
}

/** English page with translations: add the cluster (head links, og alternates, JSON-LD, links, banner). */
function annotateEnglishPage(html, { path, site }) {
  if (!hreflangMap(path)) return html;
  const root = parseHtml(html);
  const head = headOf(root);
  const og = findAll(head, (n) => n.tag === "meta" && getAttr(n, "property") === "og:site_name")[0];
  const extra = [
    ...hreflangLinks(path, site),
    el("meta", { property: "og:locale", content: LOCALE_INFO.en.og }),
    ...enabledLocales(path).map((locale) => el("meta", { property: "og:locale:alternate", content: LOCALE_INFO[locale].og })),
  ];
  insertBefore(head, og || null, extra);
  for (const script of jsonLdScripts(root)) writeJson(script, addWorkTranslations(JSON.parse(script.rawText), path, site));
  addChrome(root, path, "en");
  cleanAttrs(root);
  return serialize(root);
}

/** Localize a rendered English page. */
function localizePage(html, { locale, path, site }) {
  const ctx = { locale, path };
  const root = parseHtml(html);
  const htmlEl = findAll(root, (n) => n.tag === "html")[0];
  setAttr(htmlEl, "lang", LOCALE_INFO[locale].htmlLang);
  const head = headOf(root);
  const own = localizedPath(path, locale);
  const tr = (value, where) => translatePlain(value, locale, { path, where }).text;

  for (const node of head.children.filter((n) => n.type === "el")) {
    if (node.tag === "title") {
      const text = node.children.map((c) => c.text || "").join("");
      node.children = [{ type: "text", text: tr(text, "meta:title") }];
    } else if (node.tag === "meta") {
      const key = getAttr(node, "name") || getAttr(node, "property");
      const content = getAttr(node, "content");
      if (["description", "og:description", "twitter:description"].includes(key)) setAttr(node, "content", fitDescription(tr(content, `meta:${key}`)));
      else if (["og:title", "twitter:title", "og:image:alt", "twitter:image:alt"].includes(key)) setAttr(node, "content", tr(content, `meta:${key}`));
      else if (key === "og:url") setAttr(node, "content", absolute(site, own));
    } else if (node.tag === "link") {
      const rel = getAttr(node, "rel");
      if (rel === "canonical") setAttr(node, "href", absolute(site, own));
      else if (rel === "alternate" && getAttr(node, "type") === "text/markdown" && markdownPathFor(path)) setAttr(node, "href", localizedPath(markdownPathFor(path), locale));
    }
  }
  if (!findAll(head, (n) => n.tag === "link" && getAttr(n, "rel") === "canonical").length) insertBefore(head, null, [el("link", { rel: "canonical", href: absolute(site, own) })]);
  const og = findAll(head, (n) => n.tag === "meta" && getAttr(n, "property") === "og:site_name")[0];
  insertBefore(head, og || null, [
    ...hreflangLinks(path, site),
    el("meta", { property: "og:locale", content: LOCALE_INFO[locale].og }),
    ...["en", ...enabledLocales(path).filter((l) => l !== locale)].map((l) => el("meta", { property: "og:locale:alternate", content: LOCALE_INFO[l].og })),
  ]);
  for (const script of jsonLdScripts(root)) writeJson(script, localizeJsonLd(JSON.parse(script.rawText), { locale, path, site }));
  // The "Copy page" button's client script writes its confirmation in English.
  for (const script of findAll(root, (n) => n.tag === "script" && !getAttr(n, "type") && /textContent="Copied"/.test(n.rawText || ""))) {
    script.rawText = script.rawText.replace('textContent="Copied"', `textContent=${JSON.stringify(t(locale, "copy.copied"))}`);
  }

  const body = bodyOf(root);
  const translated = translateNode(body, ctx);
  body.children = translated.children;
  body.attrs = translated.attrs;
  body.dirty = true;
  addChrome(root, path, locale);
  cleanAttrs(root);
  return serialize(root);
}

module.exports = { localizePage, annotateEnglishPage, fitDescription, META_DESCRIPTION_MAX, MESSAGES };
