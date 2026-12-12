// Localization config (plan: citations/i18n-2026-12-11/PLAN.md, Wave B). English stays at the root;
// each language lives under its own subfolder. ENABLED_ROUTES is the wave control: a localized URL
// exists (page, .md mirror, sitemap entry, hreflang alternate) only when its English path is listed
// here. Every other /es/, /pt-br/ or /de/ path is a 404, never a redirect.

const LOCALES = ["es", "pt-br", "de"];

const LOCALE_INFO = {
  en: { hreflang: "en", htmlLang: "en", intl: "en-US", og: "en_US", name: "English" },
  es: { hreflang: "es", htmlLang: "es", intl: "es", og: "es_ES", name: "Español" },
  "pt-br": { hreflang: "pt-BR", htmlLang: "pt-BR", intl: "pt-BR", og: "pt_BR", name: "Português (Brasil)" },
  de: { hreflang: "de", htmlLang: "de", intl: "de", og: "de_DE", name: "Deutsch" },
};

const WAVE_B_ROUTES = [
  "/",
  "/guides/what-is-a-domain-backorder",
  "/guides/how-do-expired-domain-auctions-work",
  "/blog/which-backorder-service-to-use",
];

const ENABLED_ROUTES = { es: WAVE_B_ROUTES, "pt-br": WAVE_B_ROUTES, de: WAVE_B_ROUTES };

function isLocale(value) {
  return LOCALES.includes(String(value || ""));
}

function cleanPath(path) {
  const bare = String(path || "/").split(/[?#]/)[0] || "/";
  return bare.length > 1 ? bare.replace(/\/+$/, "") || "/" : bare;
}

function isEnabled(path, locale) {
  return isLocale(locale) && ENABLED_ROUTES[locale].includes(cleanPath(path));
}

function enabledLocales(path) {
  return LOCALES.filter((locale) => isEnabled(path, locale));
}

/** Enabled pages that have an English Markdown mirror (guides and blog posts). */
function markdownPathFor(path) {
  const clean = cleanPath(path);
  return /^\/(guides|blog)\/[^/]+$/.test(clean) ? `${clean}.md` : null;
}

/** "/guides/x" → "/es/guides/x"; "/" → "/es/". Keeps any query or hash. */
function localizedPath(path, locale) {
  if (!locale || locale === "en") return path;
  const match = String(path).match(/^([^?#]*)(.*)$/);
  const bare = match[1] || "/";
  return `${bare === "/" ? `/${locale}/` : `/${locale}${bare}`}${match[2]}`;
}

/** Link target for a page shown in `locale`: the localized URL when that page is enabled, else English. */
function localizeHref(href, locale) {
  if (!locale || locale === "en" || !String(href).startsWith("/") || String(href).startsWith("//")) return href;
  const bare = String(href).split(/[?#]/)[0];
  if (bare.endsWith(".md")) {
    const page = bare.slice(0, -3);
    return isEnabled(page, locale) && markdownPathFor(page) === bare ? localizedPath(href, locale) : href;
  }
  return isEnabled(bare, locale) ? localizedPath(cleanPath(bare) + String(href).slice(bare.length), locale) : href;
}

/** "/es/guides/x" → { locale: "es", path: "/guides/x" }; English paths come back unchanged. */
function splitLocale(pathname) {
  const match = String(pathname || "/").match(/^\/(es|pt-br|de)(?=\/|$)(.*)$/);
  if (!match) return { locale: "en", path: pathname || "/" };
  return { locale: match[1], path: cleanPath(match[2] || "/") };
}

/**
 * The full hreflang set for an English path (self included, x-default → English), or null when the
 * path has no translation. The same map on every member of the cluster, so the links are reciprocal.
 */
function hreflangMap(path) {
  const locales = enabledLocales(path);
  if (locales.length === 0) return null;
  const clean = cleanPath(path);
  const map = { en: clean };
  for (const locale of locales) map[LOCALE_INFO[locale].hreflang] = localizedPath(clean, locale);
  map["x-default"] = clean;
  return map;
}

module.exports = {
  LOCALES,
  LOCALE_INFO,
  WAVE_B_ROUTES,
  ENABLED_ROUTES,
  isLocale,
  cleanPath,
  isEnabled,
  enabledLocales,
  markdownPathFor,
  localizedPath,
  localizeHref,
  splitLocale,
  hreflangMap,
};
