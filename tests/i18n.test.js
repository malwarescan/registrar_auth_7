// Localization gates (plan: citations/i18n-2026-12-11/PLAN.md §2.12, Wave B). Every enabled page in
// every locale: full reciprocal hreflang, self-canonical, html lang, no untranslated catalog keys, no
// English outside lang="en", the same numbers, prices, dates and tag slugs as the English page, verbatim
// quotes, translated ownership line, JSON-LD inLanguage/translation links with USD, Markdown mirrors,
// per-locale sitemaps, llms.txt, and the server's routing (no redirects, 404 outside the wave).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { ENABLED_ROUTES, LOCALES, LOCALE_INFO, hreflangMap, isEnabled, localizedPath, markdownPathFor } = require("../server/i18n/config");
const { CATALOGS, drainMisses } = require("../server/i18n/catalog");
const { MESSAGES } = require("../server/i18n/messages");
const { parseTemplate, signature } = require("../server/i18n/segments");
const { properNouns } = require("../server/i18n/names");
const { formatUsd } = require("../server/i18n/format");
const { REVIEW_STATUS, NATIVE_HUMAN_REVIEW } = require("../server/i18n/status");
const { OWNERSHIP_BY_LOCALE } = require("../server/i18n/ownership");
const { renderEnglish, renderEnglishMarkdownSource, renderLocalized, renderLocalizedMarkdown } = require("../server/i18n/routes");
const { buildLocaleSitemapEntries, buildCoreSitemapEntries, resolveSitemapResponse, buildSitemapIndex } = require("../server/sitemap");

const SITE = "https://urlsnatcher.com";
const ROOT = path.join(__dirname, "..");
const LONG = 600_000;

const FOOTER_NOTE = {
  es: "Traducido de la página en inglés; los precios, las fechas y las citas se toman de ella sin cambios.",
  "pt-br": "Traduzido da página em inglês; preços, datas e citações são reproduzidos dela sem alterações.",
  de: "Aus der englischen Seite übersetzt; Preise, Datumsangaben und Zitate sind unverändert von dort übernommen.",
};

/** English-only function words: none of these is a word in Spanish, Portuguese or German. */
const ENGLISH_WORDS = [
  "the", "and", "with", "which", "your", "you", "this", "that", "from", "are", "is", "of", "to", "have", "been",
  "what", "when", "where", "who", "how", "does", "doesn't", "isn't", "can't", "only", "every", "each", "than",
  "lowest", "cheapest", "price", "prices", "renewal", "renewals", "checked", "year", "years", "first", "not", "or",
  "by", "on", "it", "its", "be", "if", "listed", "verified", "they", "their", "after", "before",
  "auction", "auctions", "charged", "charges", "fee", "fees", "bid", "bids", "days", "hours",
];
const ENGLISH_RE = () => new RegExp(`(?<![\\p{L}\\d'’-])(${ENGLISH_WORDS.join("|")})(?![\\p{L}\\d'’-])`, "giu");

/** Product, program and source names that stay English by rule (proper nouns). */
const PRODUCT_NAMES = ["Domain Broker Services", "GoDaddy Auctions", "NameSilo Questions", "Discount Club", "Account Lock", "Closeout", "Regular"];

const BANNED_SUPERLATIVE = {
  es: /\b(el|la|los|las) mejor(es)?\b/i,
  "pt-br": /\b(o|a|os|as) melhor(es)?\b/i,
  de: /\b(der|die|das|den|dem|des) beste[nrms]?\b/i,
};

/** TAGS-SPEC rule 4: no lack disclaimers in any language. */
const LACK_WORDING = {
  es: /\bno ofrece\b|\bcarece\b|\bno (?:está )?disponible\b|\bno verificado\b/i,
  "pt-br": /\bnão oferece\b|\bcarece\b|\bnão (?:está )?disponível\b|\bnão verificado\b/i,
  de: /\bbietet (?:kein|nicht)|\bfehlt\b|\bnicht verfügbar\b|\bnicht verifiziert\b/i,
};

/** No page may claim a human or native-speaker review, or describe the text as machine translation pending review. */
const REVIEW_CLAIM = /muttersprachl|hablante nativ|falante nativ|native speaker|revisi[óo]n humana|revis[ãa]o humana|menschlich geprüft|maschinell übersetzt|traducción automática|tradução automática/i;

const decode = (html) =>
  html
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function stripElements(html, attr) {
  let out = html;
  for (let guard = 0; guard < 10_000; guard += 1) {
    const match = out.match(new RegExp(`<([a-z0-9]+)\\b[^>]*${attr.source}[^>]*>`, "i"));
    if (!match || match.index == null) break;
    const tag = match[1];
    const start = match.index;
    let depth = 0;
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    re.lastIndex = start;
    let end = out.length;
    for (let m = re.exec(out); m; m = re.exec(out)) {
      if (m[0].endsWith("/>")) continue;
      depth += m[1] ? -1 : 1;
      if (depth === 0) {
        end = m.index + m[0].length;
        break;
      }
    }
    out = out.slice(0, start) + " " + out.slice(end);
  }
  return out;
}

const withoutScripts = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<svg[\s\S]*?<\/svg>/g, " ");
const text = (html) => decode(withoutScripts(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const bodyOf = (html) => html.slice(html.indexOf("<body"));

function localizedText(html) {
  let out = withoutScripts(bodyOf(html));
  out = stripElements(out, /lang="en"/);
  out = stripElements(out, /data-i18n-translation/);
  out = stripElements(out, /data-language-links/);
  out = out.replace(/<code[\s\S]*?<\/code>/g, " ");
  return text(out);
}

/**
 * Every written date as ISO (YYYY-MM-DD, or YYYY-MM for a month and year), so a date compares by value:
 * English "30 November 2026", "Nov 30, 2026", "2026-11-30" and localized "30 de noviembre de 2026",
 * "30 de nov. de 2026", "30. November 2026" all become 2026-11-30. A wrong day, month or year still fails.
 */
const MONTHS = {};
function monthTable(locale) {
  if (MONTHS[locale]) return MONTHS[locale];
  const intl = locale === "en" ? "en-US" : LOCALE_INFO[locale].intl;
  const names = new Map();
  for (let m = 1; m <= 12; m += 1) {
    const d = new Date(Date.UTC(2026, m - 1, 15));
    for (const month of ["long", "short"]) names.set(new Intl.DateTimeFormat(intl, { month, timeZone: "UTC" }).format(d).replace(/\.$/, "").toLowerCase(), m);
  }
  if (locale === "en") names.set("sept", 9);
  const alt = [...names.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  MONTHS[locale] = { names, alt };
  return MONTHS[locale];
}
const pad2 = (n) => String(n).padStart(2, "0");
function normalizeDates(value, locale) {
  const { names, alt } = monthTable(locale);
  const m = (name) => pad2(names.get(name.toLowerCase().replace(/\.$/, "")));
  let out = value;
  if (locale === "en") {
    out = out.replace(new RegExp(`\\b(\\d{1,2}) (${alt})\\.? (\\d{4})\\b`, "gi"), (_, d, mo, y) => `${y}-${m(mo)}-${pad2(d)}`);
    out = out.replace(new RegExp(`\\b(${alt})\\.? (\\d{1,2}), (\\d{4})\\b`, "gi"), (_, mo, d, y) => `${y}-${m(mo)}-${pad2(d)}`);
    out = out.replace(new RegExp(`\\b(${alt}) (\\d{4})\\b`, "gi"), (_, mo, y) => `${y}-${m(mo)}`);
  } else {
    out = out.replace(new RegExp(`(?<![\\p{L}\\d])(\\d{1,2})\\.? (?:de )?(${alt})\\.?(?: de)? (\\d{4})(?!\\d)`, "giu"), (_, d, mo, y) => `${y}-${m(mo)}-${pad2(d)}`);
    out = out.replace(new RegExp(`(?<![\\p{L}])(${alt})(?: de)? (\\d{4})(?!\\d)`, "giu"), (_, mo, y) => `${y}-${m(mo)}`);
  }
  return out;
}

function digitRuns(value, locale) {
  value = normalizeDates(value, locale);
  const ungrouped = locale === "en" ? value.replace(/(\d),(?=\d{3}(?!\d))/g, "$1") : value.replace(/(\d)[.  ](?=\d{3}(?!\d))/g, "$1");
  return (ungrouped.match(/\d+/g) ?? []).sort();
}

function comparableText(html) {
  let out = withoutScripts(bodyOf(html));
  out = stripElements(out, /data-i18n-translation/);
  out = stripElements(out, /data-i18n-disclosure/);
  return text(out.replace(/\shref="[^"]*"/g, ""));
}

const attrValues = (html, attr) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, "g"))].map((m) => m[1]).sort();

function jsonLdNodes(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
    const data = JSON.parse(m[1]);
    const list = Array.isArray(data) ? data : [data];
    return list.flatMap((item) => item["@graph"] ?? [item]);
  });
}

function allValues(value, key) {
  if (Array.isArray(value)) return value.flatMap((item) => allValues(item, key));
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => [...(k === key ? [v] : []), ...allValues(v, key)]);
}

function stripAllowed(value) {
  let out = value;
  for (const name of [...properNouns(), ...PRODUCT_NAMES].sort((a, b) => b.length - a.length)) out = out.split(name).join(" ");
  return out.replace(/https?:\/\/\S+|[\w.-]+@[\w.-]+|\b[\w-]+(\.[\w-]+)+\S*|(?<![\w])\.[a-z]{2,}\b/g, " ");
}

function headLinks(html) {
  const map = {};
  for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) map[m[1]] = m[2];
  return map;
}
const canonicalOf = (html) => (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
const metaContent = (html, key) => decode((html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`)) || [])[1] ?? "");
const titleOf = (html) => decode((html.match(/<title>([^<]*)<\/title>/) || [])[1] ?? "");
const absoluteMap = (p) => Object.fromEntries(Object.entries(hreflangMap(p)).map(([k, v]) => [k, `${SITE}${v}`]));
const count = (haystack, needle) => haystack.split(needle).length - 1;

const paths = [...new Set(LOCALES.flatMap((locale) => ENABLED_ROUTES[locale]))];

test("catalogs: same keys in every locale; placeholders, tags and digits preserved; no superlatives or lack wording", () => {
  const keysets = LOCALES.map((locale) => Object.keys(CATALOGS[locale]).sort().join("\n"));
  assert.equal(new Set(keysets).size, 1);
  assert.ok(Object.keys(CATALOGS.es).length > 100);
  for (const locale of LOCALES) {
    const problems = [];
    for (const [key, value] of Object.entries(CATALOGS[locale])) {
      if (!value.trim()) problems.push(`empty: ${key}`);
      if (signature(key) !== signature(value)) problems.push(`placeholders: ${key} → ${value}`);
      try {
        parseTemplate(value);
      } catch (error) {
        problems.push(String(error));
      }
      if (BANNED_SUPERLATIVE[locale].test(value)) problems.push(`superlative: ${value}`);
      if (LACK_WORDING[locale].test(value)) problems.push(`lack wording: ${value}`);
      const digits = (s) => (s.replace(/\{[a-z]+\d+\}|<\/?g\d+>/g, "").match(/\d+/g) ?? []).sort().join(",");
      if (digits(key) !== digits(value)) problems.push(`hand-written number: ${key} → ${value}`);
    }
    assert.deepEqual(problems, [], locale);
  }
});

test("chrome messages exist in every locale with the same arguments; the footer note is the exact sentence", () => {
  const args = (m) => [...m.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
  for (const locale of LOCALES) {
    for (const [id, source] of Object.entries(MESSAGES.en)) {
      assert.ok(MESSAGES[locale][id], `${locale} ${id}`);
      assert.equal(args(MESSAGES[locale][id]), args(source), `${locale} ${id}`);
    }
    assert.equal(MESSAGES[locale]["i18n.footerNote"], FOOTER_NOTE[locale]);
    assert.doesNotMatch(MESSAGES[locale]["i18n.footerNote"], REVIEW_CLAIM);
  }
});

test("review status is AI editorial review; no native or human review is claimed", () => {
  assert.equal(REVIEW_STATUS, "AI editorial review");
  assert.equal(NATIVE_HUMAN_REVIEW, false);
});

test("ownership line: one translated constant per locale, used verbatim by the catalog", () => {
  const key = Object.keys(CATALOGS.es).find((k) => k.startsWith("{n0} is run by {n1}. <g0>About this site</g0>."));
  assert.ok(key, "footer ownership key");
  for (const locale of LOCALES) {
    const filled = CATALOGS[locale][key].replace("{n0}", "URL Snatcher").replace("{n1}", "NameSilo");
    assert.ok(filled.startsWith(OWNERSHIP_BY_LOCALE[locale]), `${locale}: ${filled}`);
  }
  assert.equal(OWNERSHIP_BY_LOCALE.en, "URL Snatcher is run by NameSilo.");
});

test("prices stay USD with locale formatting only", () => {
  assert.equal(formatUsd(19.99, "es").replace(/\s/g, " "), "19,99 US$");
  assert.equal(formatUsd(19.99, "pt-br").replace(/\s/g, " "), "US$ 19,99");
  assert.equal(formatUsd(19.99, "de").replace(/\s/g, " "), "19,99 $");
});

for (const locale of LOCALES) {
  test(`${locale}: every enabled page passes the localization gates`, { timeout: LONG }, () => {
    const failures = [];
    for (const p of ENABLED_ROUTES[locale]) {
      drainMisses();
      const en = renderEnglish(p, SITE);
      const loc = renderLocalized(locale, p, SITE);
      const misses = drainMisses().filter((miss) => miss.locale === locale);
      if (misses.length) failures.push(`${p}: ${misses.length} untranslated keys, e.g. ${misses[0].key}`);
      if (loc.includes("data-i18n-missing")) failures.push(`${p}: English fallback rendered`);

      // Head: html lang, self-canonical, full reciprocal hreflang (also on the English page), og:locale.
      const own = `${SITE}${localizedPath(p, locale)}`;
      if (!loc.includes(`<html lang="${LOCALE_INFO[locale].htmlLang}"`)) failures.push(`${p}: html lang`);
      if (canonicalOf(loc) !== own) failures.push(`${p}: canonical ${canonicalOf(loc)} != ${own}`);
      if (count(loc, 'rel="canonical"') !== 1) failures.push(`${p}: canonical count`);
      if (metaContent(loc, "og:url") && metaContent(loc, "og:url") !== own) failures.push(`${p}: og:url`);
      const map = absoluteMap(p);
      if (JSON.stringify(headLinks(loc)) !== JSON.stringify(map)) failures.push(`${p}: hreflang set differs ${JSON.stringify(headLinks(loc))}`);
      if (JSON.stringify(headLinks(en)) !== JSON.stringify(map)) failures.push(`${p}: English page lacks the same hreflang set`);
      if (map[LOCALE_INFO[locale].hreflang] !== own || map["x-default"] !== map.en) failures.push(`${p}: hreflang map not reciprocal`);
      if (metaContent(loc, "og:locale") !== LOCALE_INFO[locale].og) failures.push(`${p}: og:locale`);

      // Title ≤ 60 before the site suffix; description ≤ 155, whole sentences, translated.
      const title = titleOf(loc).replace(/ \| URL Snatcher$/, "");
      if (title.length > 60) failures.push(`${p}: title ${title.length} chars: ${title}`);
      const desc = metaContent(loc, "description");
      if (!desc || desc.length > 155 || desc.endsWith("…")) failures.push(`${p}: description ${desc.length} chars: ${desc}`);
      if (ENGLISH_RE().test(stripAllowed(`${title} ${desc}`))) failures.push(`${p}: title/description not translated`);

      // No English left outside lang="en"; no superlatives, lack wording or review claims.
      const visible = stripAllowed(localizedText(loc));
      const leftovers = [...visible.matchAll(ENGLISH_RE())].map((m) => m[0]);
      if (leftovers.length) {
        const at = visible.search(ENGLISH_RE());
        failures.push(`${p}: English words outside lang="en": ${[...new Set(leftovers)].slice(0, 8).join(", ")} … "${visible.slice(Math.max(0, at - 80), at + 80)}"`);
      }
      if (BANNED_SUPERLATIVE[locale].test(visible)) failures.push(`${p}: superlative verdict`);
      if (LACK_WORDING[locale].test(visible)) failures.push(`${p}: lack wording`);
      if (REVIEW_CLAIM.test(text(loc))) failures.push(`${p}: review claim`);

      // Footer note, exactly once; ownership line once per English occurrence.
      if (count(decode(loc), FOOTER_NOTE[locale]) !== 1) failures.push(`${p}: footer note`);
      // Compared case-insensitively: after "Disclosure:" the sentence continues in lower case in pt-BR ("o URL Snatcher …").
      const enOwn = count(text(en), OWNERSHIP_BY_LOCALE.en);
      if (enOwn === 0 || count(text(loc).toLowerCase(), OWNERSHIP_BY_LOCALE[locale].toLowerCase()) !== enOwn) failures.push(`${p}: ownership line (${enOwn} in English)`);

      // Same numbers, prices and dates; same tag slugs; no English-format prices.
      const enDigits = digitRuns(comparableText(en), "en");
      const locDigits = digitRuns(comparableText(loc), locale);
      if (enDigits.join(",") !== locDigits.join(",")) {
        const diff = new Map();
        enDigits.forEach((d) => diff.set(d, (diff.get(d) ?? 0) + 1));
        locDigits.forEach((d) => diff.set(d, (diff.get(d) ?? 0) - 1));
        failures.push(`${p}: numbers differ ${JSON.stringify([...diff].filter(([, n]) => n !== 0).slice(0, 10))}`);
      }
      if (/(?<![A-Z])\$\d/.test(localizedText(loc))) failures.push(`${p}: English-format price ($n)`);
      for (const attr of ["data-tag", "data-tags", "data-tag-rule", "data-sort"]) {
        if (attrValues(en, attr).join("|") !== attrValues(loc, attr).join("|")) failures.push(`${p}: ${attr} differs`);
      }

      // Verbatim quotes with a labelled translation.
      for (const m of loc.matchAll(/<span lang="en" data-verbatim="quote">([\s\S]*?)<\/span>/g)) {
        if (!text(en).includes(text(m[1]).trim())) failures.push(`${p}: quote not verbatim`);
      }
      if ((loc.match(/data-verbatim=/g) ?? []).length > (loc.match(/data-i18n-translation/g) ?? []).length) failures.push(`${p}: verbatim item without translation`);

      // JSON-LD: page nodes at the localized URL with inLanguage + translationOfWork; USD; same prices.
      const nodes = jsonLdNodes(loc);
      const enNodes = jsonLdNodes(en);
      const PAGE_TYPES = ["WebPage", "Article", "BlogPosting", "FAQPage", "AboutPage", "CollectionPage"];
      const pageNodes = nodes.filter((n) => typeof n["@id"] === "string" && n["@id"].startsWith(`${own}#`) && [n["@type"]].flat().some((t) => PAGE_TYPES.includes(String(t))));
      if (pageNodes.length === 0) failures.push(`${p}: no JSON-LD node for the localized URL`);
      for (const n of pageNodes) {
        if (n.inLanguage !== LOCALE_INFO[locale].hreflang) failures.push(`${p}: ${n["@id"]} inLanguage`);
        if (!n.translationOfWork?.["@id"]) failures.push(`${p}: ${n["@id"]} translationOfWork`);
      }
      if (!enNodes.some((n) => Array.isArray(n.workTranslation))) failures.push(`${p}: English JSON-LD has no workTranslation`);
      if (allValues(nodes, "priceCurrency").some((v) => v !== "USD")) failures.push(`${p}: priceCurrency not USD`);
      if (JSON.stringify(allValues(nodes, "price")) !== JSON.stringify(allValues(enNodes, "price"))) failures.push(`${p}: JSON-LD prices changed`);
      for (const key of ["name", "headline", "description", "text"]) {
        for (const value of allValues(pageNodes, key)) {
          if (typeof value === "string" && ENGLISH_RE().test(stripAllowed(value))) failures.push(`${p}: JSON-LD ${key} not translated: ${value.slice(0, 80)}`);
        }
      }
      // Internal links to enabled pages stay in the language.
      for (const other of ENABLED_ROUTES[locale].filter((x) => x !== "/")) {
        if (loc.includes(`href="${other}"`) && !loc.includes(`href="${localizedPath(other, locale)}"`)) failures.push(`${p}: link to ${other} not localized`);
      }
    }
    assert.deepEqual(failures, []);
  });
}

test("every enabled page with an English Markdown mirror has a translated one with the same numbers", { timeout: LONG }, () => {
  const failures = [];
  for (const locale of LOCALES) {
    for (const p of ENABLED_ROUTES[locale].filter((x) => markdownPathFor(x))) {
      drainMisses();
      const md = renderLocalizedMarkdown(locale, p, SITE);
      const misses = drainMisses().filter((m) => m.locale === locale);
      if (!md) failures.push(`${locale} ${p}: no Markdown`);
      if (misses.length) failures.push(`${locale} ${p}: ${misses.length} untranslated, e.g. ${misses[0].key}`);
      const en = renderEnglishMarkdownSource(p, SITE) ?? "";
      const strip = (v) => v.replace(/\]\([^)]*\)/g, "]").replace(/https?:\/\/\S+/g, "").replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "");
      if (digitRuns(strip(en), "en").join(",") !== digitRuns(strip(md ?? ""), locale).join(",")) failures.push(`${locale} ${p}: Markdown numbers differ`);
      if (!(md ?? "").includes(`${SITE}${localizedPath(p, locale)}`)) failures.push(`${locale} ${p}: Markdown does not name its own URL`);
      if (LACK_WORDING[locale].test(md ?? "")) failures.push(`${locale} ${p}: lack wording in Markdown`);
    }
  }
  assert.deepEqual(failures, []);
});

test("per-locale sitemaps list every enabled page with the full reciprocal alternate set; English entries carry it too", () => {
  for (const locale of LOCALES) {
    const entries = buildLocaleSitemapEntries(locale, { isProduction: true });
    assert.deepEqual(entries.map((e) => e.pathname), ENABLED_ROUTES[locale].map((p) => `${SITE}${localizedPath(p, locale)}`));
    for (const e of entries) assert.equal(e.alternates[LOCALE_INFO[locale].hreflang], e.pathname);
    const xml = resolveSitemapResponse(`/sitemap-${locale}.xml`, { isProduction: true });
    assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
    assert.match(buildSitemapIndex({ isProduction: true }), new RegExp(`/sitemap-${locale}\\.xml`));
  }
  const core = buildCoreSitemapEntries({ isProduction: true });
  for (const p of ENABLED_ROUTES.es) {
    const loc = p === "/" ? `${SITE}/` : `${SITE}${p}`;
    const item = core.find((e) => e.pathname === loc);
    assert.ok(item, p);
    assert.deepEqual(item.alternates, absoluteMap(p));
  }
  assert.equal(core.find((e) => e.pathname === `${SITE}/guides`).alternates, undefined);
  assert.equal(isEnabled("/guides", "es"), false);
});

test("llms.txt lists one line per language root", () => {
  const llms = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
  for (const locale of LOCALES) assert.ok(llms.includes(`${SITE}${localizedPath("/", locale)}`), locale);
});

test("server: localized pages answer 200 with Content-Language, no redirects; paths outside the wave are 404", { timeout: 120_000 }, async () => {
  const port = 4300 + Math.floor(Math.random() * 600);
  const server = spawn(process.execPath, ["server.js"], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  try {
    const deadline = Date.now() + 60_000;
    for (;;) {
      try {
        await fetch(`http://127.0.0.1:${port}/health`);
        break;
      } catch (error) {
        if (Date.now() > deadline) throw error;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    for (const locale of LOCALES) {
      for (const p of ENABLED_ROUTES[locale]) {
        const res = await fetch(`http://127.0.0.1:${port}${localizedPath(p, locale)}`, { redirect: "manual", headers: { "Accept-Language": "en-US" } });
        assert.equal(res.status, 200, `${locale} ${p}`);
        assert.equal(res.headers.get("content-language"), LOCALE_INFO[locale].htmlLang);
        const html = await res.text();
        assert.ok(html.includes(`<html lang="${LOCALE_INFO[locale].htmlLang}"`));
        if (markdownPathFor(p)) {
          const md = await fetch(`http://127.0.0.1:${port}${localizedPath(markdownPathFor(p), locale)}`, { redirect: "manual" });
          assert.equal(md.status, 200, `${locale} ${p}.md`);
        }
      }
      for (const off of ["/auctions", "/guides", "/about", "/blog/stop-domain-expiring-by-accident", "/guides/what-is-a-domain-backorder/extra"]) {
        const res = await fetch(`http://127.0.0.1:${port}/${locale}${off}`, { redirect: "manual" });
        assert.equal(res.status, 404, `${locale}${off}`);
      }
    }
    // English is never redirected by Accept-Language, and carries the hreflang cluster.
    const en = await fetch(`http://127.0.0.1:${port}/`, { redirect: "manual", headers: { "Accept-Language": "de-DE,de;q=0.9" } });
    assert.equal(en.status, 200);
    assert.match(await en.text(), /<link rel="alternate" hreflang="de" href="https:\/\/urlsnatcher\.com\/de\/">/);
    assert.equal((await fetch(`http://127.0.0.1:${port}/fr/`, { redirect: "manual" })).status, 404);
  } finally {
    server.kill();
  }
});
