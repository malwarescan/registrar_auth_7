// JSON-LD for a localized page: translated name/description/FAQ text, inLanguage, the page's own
// nodes re-identified at the localized URL with translationOfWork → the English node. Unchanged:
// priceCurrency (USD), every number and machine value, entity @ids (Organization, WebSite) and
// Dataset entities (one per dataset in every language).
const { LOCALE_INFO, enabledLocales, isEnabled, localizedPath } = require("./config");
const { translatePlain } = require("./catalog");

const TEXT_KEYS = new Set(["name", "headline", "description", "text", "alternativeHeadline", "abstract", "caption", "disambiguatingDescription", "articleSection", "about", "keywords"]);
const URL_KEYS = new Set(["@id", "url", "item", "mainEntityOfPage", "isBasedOn"]);
const PAGE_TYPES = new Set(["WebPage", "AboutPage", "CollectionPage", "ItemPage", "FAQPage", "QAPage", "Article", "BlogPosting", "TechArticle", "Report", "ProfilePage", "HowTo"]);
const DATA_TYPES = new Set(["Dataset", "DataDownload", "DataCatalog", "DataFeed"]);
const STABLE_TYPES = new Set(["Organization", "WebSite", "Corporation", "ImageObject", "DefinedTermSet", "DefinedTerm", "Person"]);
const STABLE_FRAGMENTS = /#(organization|website|logo)$/;

function types(node) {
  const value = node["@type"];
  return Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
}

function englishUrlOf(site, path) {
  return path === "/" ? `${site}/` : `${site}${path}`;
}

function localizeJsonLd(data, ctx) {
  const site = ctx.site;
  const englishUrl = englishUrlOf(site, ctx.path);
  const localUrl = `${site}${localizedPath(ctx.path, ctx.locale)}`;
  const lang = LOCALE_INFO[ctx.locale].hreflang;

  const rewriteUrl = (value) => {
    if (STABLE_FRAGMENTS.test(value)) return value;
    const bare = value.split("#")[0];
    const hash = value.includes("#") ? value.slice(value.indexOf("#")) : "";
    if (bare === englishUrl || bare === englishUrl.replace(/\/$/, "") || bare === `${englishUrl}/`) return `${localUrl}${hash}`;
    if (bare.startsWith(`${site}/`)) {
      const rest = bare.slice(site.length).replace(/\/+$/, "") || "/";
      if (isEnabled(rest, ctx.locale)) return `${site}${localizedPath(rest, ctx.locale)}${hash}`;
    }
    return value;
  };

  const walk = (value, inData) => {
    if (Array.isArray(value)) return value.map((item) => walk(item, inData));
    if (!value || typeof value !== "object") return value;
    const nodeTypes = types(value);
    const isData = inData || nodeTypes.some((type) => DATA_TYPES.has(type));
    const isStable = nodeTypes.some((type) => STABLE_TYPES.has(type));
    const out = {};
    const originalId = typeof value["@id"] === "string" ? value["@id"] : null;
    for (const [key, raw] of Object.entries(value)) {
      if (typeof raw === "string" && TEXT_KEYS.has(key) && !(key === "name" && isStable) && key !== "caption") {
        out[key] = translatePlain(raw, ctx.locale, { path: ctx.path, where: `jsonld:${key}` }).text;
      } else if (typeof raw === "string" && URL_KEYS.has(key) && !isData && !isStable) {
        out[key] = rewriteUrl(raw);
      } else if (key === "inLanguage") {
        out[key] = raw;
      } else {
        out[key] = walk(raw, isData);
      }
    }
    if (nodeTypes.some((type) => PAGE_TYPES.has(type))) {
      out.inLanguage = lang;
      if (originalId && out["@id"] !== originalId) out.translationOfWork = { "@id": originalId };
    }
    return out;
  };
  return walk(data, false);
}

/** English side of the cluster: the page's own nodes list their translations (workTranslation). */
function addWorkTranslations(data, path, site) {
  const locales = enabledLocales(path);
  if (locales.length === 0) return data;
  const englishUrl = englishUrlOf(site, path);
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== "object") return value;
    const out = {};
    for (const [key, raw] of Object.entries(value)) out[key] = walk(raw);
    const id = typeof value["@id"] === "string" ? value["@id"] : null;
    const bare = id ? id.split("#")[0] : null;
    const own = bare && (bare === englishUrl || bare === englishUrl.replace(/\/$/, "") || `${bare}/` === englishUrl);
    if (own && !STABLE_FRAGMENTS.test(id) && types(value).some((type) => PAGE_TYPES.has(type))) {
      const fragment = id.includes("#") ? id.slice(id.indexOf("#")) : "";
      out.inLanguage = "en";
      out.workTranslation = locales.map((locale) => ({ "@id": `${site}${localizedPath(path, locale)}${fragment}`, inLanguage: LOCALE_INFO[locale].hreflang }));
    }
    return out;
  };
  return walk(data);
}

module.exports = { localizeJsonLd, addWorkTranslations, PAGE_TYPES };
