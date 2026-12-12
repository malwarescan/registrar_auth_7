const { listPublishedIntents } = require("./published-catalog");
const { listSitemapCandidates } = require("./candidate-store/durable-candidates");
const { toAbsolutePublicUrl } = require("./public-url");
const { listGuideSlugs, getGuide, MODIFIED: GUIDES_MODIFIED } = require("./guides/guide-content");
const { listPublishedPosts, renderPost, blogPostPath } = require("./blog/posts");
const { listAnswers } = require("./answers/answers-content");
const { ENABLED_ROUTES, LOCALES, LOCALE_INFO, hreflangMap, localizedPath } = require("./i18n/config");

// /answers and every answer page, with the page's last update as lastmod.
function listAnswerSitemapEntries(answers = listAnswers()) {
  if (!answers.length) return [];
  const newest = answers.map((answer) => answer.modified).sort().at(-1);
  return [{ pathname: "/answers", lastmod: newest }, ...answers.map((answer) => ({ pathname: `/answers/${answer.slug}`, lastmod: answer.modified }))];
}

// Approved blog posts only; /blog itself is listed once at least one is approved.
function listBlogSitemapEntries(posts = listPublishedPosts()) {
  if (!posts.length) return [];
  const rendered = posts.map(renderPost);
  const newest = rendered.map((post) => post.dateModified).sort().at(-1);
  return [{ pathname: "/blog", lastmod: newest }, ...rendered.map((post) => ({ pathname: blogPostPath(post.slug), lastmod: post.dateModified }))];
}

// Loaded lazily: the hub renderer pulls in the store modules.
function listIndexableHubEntries() {
  return require("./renderers/auction-hubs").listIndexableHubEntries();
}

// Date each core page's content last changed (YYYY-MM-DD).
const CORE_PAGE_LASTMOD = {
  "/": "2026-11-05",
  "/experiments/intent-fetch/": "2026-11-05",
  "/methodology/": "2026-11-05",
  "/about/": "2026-11-05",
  "/data/": "2026-11-05",
  "/data/domain-listings": "2026-11-05",
  "/data/domain-feed": "2026-11-05",
  "/data/domain-graph": "2026-11-05",
  "/guides": GUIDES_MODIFIED,
};

// Domain pages (/domains/*) are not in any sitemap: they stay live and
// index,follow, but the sitemap only asks crawlers for guides, blog posts, hubs
// and other lasting pages. /sitemap-domains-indexed.xml still answers with an
// empty urlset for anything that fetches it directly.
// One sitemap per language (/sitemap-es.xml, /sitemap-pt-br.xml, /sitemap-de.xml) lists the
// localized pages enabled in server/i18n/config.js, each with its full hreflang alternate set.
const LOCALE_SITEMAP_PATHS = LOCALES.map((locale) => `/sitemap-${locale}.xml`);

const SITEMAP_INDEX_CHILDREN = [
  "/sitemap-core.xml",
  "/sitemap-intents.xml",
  ...LOCALE_SITEMAP_PATHS,
];

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatLastmod(isoValue) {
  if (!isoValue) return null;
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function resolveDomainLastmod(record) {
  return formatLastmod(
    record?.statusVerifiedAt || record?.updatedAt || record?.publishedAt || record?.createdAt
  );
}

function getCoreSitemapPaths() {
  return [
    "/",
    "/experiments/intent-fetch/",
    "/methodology/",
    "/about/",
    "/data/",
    "/data/domain-listings",
    "/data/domain-feed",
    "/data/domain-graph",
    "/guides",
    ...listGuideSlugs().map((slug) => `/guides/${slug}`),
    ...listBlogSitemapEntries().map((entry) => entry.pathname),
    ...listAnswerSitemapEntries().map((entry) => entry.pathname),
    // Auction hubs: /auctions always, sub-hubs only while they list enough
    // running auctions to be worth indexing.
    ...listIndexableHubEntries().map((entry) => entry.pathname),
  ];
}

function getIntentSitemapPaths() {
  return listPublishedIntents()
    .map((intent) => {
      const slug = String(intent.slug || intent.intentSlug || "").trim();
      return slug ? `/intents/${slug}` : null;
    })
    .filter(Boolean)
    .filter((pathname) => !pathname.includes("?"));
}

function getIndexedDomainSitemapPaths(options = {}) {
  return listSitemapCandidates(options)
    .map((record) => (record.slug ? `/domains/${record.slug}` : null))
    .filter(Boolean)
    .filter((pathname) => !pathname.includes("?"));
}

// Every path the sitemap index lists (no /domains/* pages).
function buildStableSitemapPaths() {
  return [...new Set([
    ...getCoreSitemapPaths(),
    ...getIntentSitemapPaths(),
  ])];
}

function buildUrlsetXml(entries) {
  const urls = entries
    .map(({ pathname, lastmod, changefreq, priority, alternates }) => {
      const loc = escapeXml(pathname);
      const lastmodTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : "";
      const changefreqTag = changefreq ? `<changefreq>${escapeXml(changefreq)}</changefreq>` : "";
      const priorityTag = priority ? `<priority>${escapeXml(priority)}</priority>` : "";
      const alternateTags = alternates
        ? Object.entries(alternates).map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(href)}"/>`).join("")
        : "";
      return `<url><loc>${loc}</loc>${lastmodTag}${changefreqTag}${priorityTag}${alternateTags}</url>`;
    })
    .join("\n");
  const xhtml = entries.some((entry) => entry.alternates) ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtml}>
${urls}
</urlset>`;
}

// The full hreflang set for an English path as absolute URLs, or undefined when it has no translations.
function absoluteAlternates(pathname, options = {}) {
  const map = hreflangMap(pathname.replace(/\/+$/, "") || "/");
  if (!map) return undefined;
  return Object.fromEntries(Object.entries(map).map(([lang, href]) => [lang, toAbsolutePublicUrl(href, options)]));
}

function buildLocaleSitemapEntries(locale, options = {}) {
  const english = new Map(buildCoreSitemapEntries(options).map((entry) => [entry.englishPath, entry]));
  return ENABLED_ROUTES[locale].map((path) => ({
    pathname: toAbsolutePublicUrl(localizedPath(path, locale), options),
    lastmod: english.get(path)?.lastmod || null,
    changefreq: "monthly",
    alternates: absoluteAlternates(path, options),
  }));
}

function buildSitemapIndexXml(entries) {
  const nodes = entries
    .map(({ pathname, lastmod }) => {
      const loc = escapeXml(pathname);
      const lastmodTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : "";
      return `<sitemap><loc>${loc}</loc>${lastmodTag}</sitemap>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${nodes}
</sitemapindex>`;
}

// Search Console reports an error for a child sitemap with no URLs, so the
// index only lists children that currently have entries.
function buildSitemapIndex(options = {}) {
  const now = formatLastmod(new Date().toISOString());
  const entries = SITEMAP_INDEX_CHILDREN
    .filter((pathname) => CHILD_ENTRY_BUILDERS[pathname](options).length > 0)
    .map((pathname) => ({
      pathname: toAbsolutePublicUrl(pathname, options),
      lastmod: now,
    }));
  return buildSitemapIndexXml(entries);
}

function guideLastmod(pathname) {
  const guide = getGuide(pathname.slice("/guides/".length));
  return (guide && guide.modified) || GUIDES_MODIFIED;
}

function buildCoreSitemapEntries(options = {}) {
  // Hub lastmod is when the auction data was fetched.
  const hubLastmod = new Map(listIndexableHubEntries().map((entry) => [entry.pathname, formatLastmod(entry.lastmod)]));
  const blogLastmod = new Map([...listBlogSitemapEntries(), ...listAnswerSitemapEntries()].map((entry) => [entry.pathname, entry.lastmod]));
  return getCoreSitemapPaths().map((pathname) => ({
    englishPath: pathname.replace(/\/+$/, "") || "/",
    pathname: toAbsolutePublicUrl(pathname, options),
    alternates: absoluteAlternates(pathname, options),
    lastmod: hubLastmod.has(pathname)
      ? hubLastmod.get(pathname)
      : CORE_PAGE_LASTMOD[pathname] || blogLastmod.get(pathname) || (pathname.startsWith("/guides/") ? guideLastmod(pathname) : null),
    changefreq: hubLastmod.has(pathname) ? "daily" : "monthly",
  }));
}

function buildCoreSitemap(options = {}) {
  return buildUrlsetXml(buildCoreSitemapEntries(options));
}

function buildIntentSitemapEntries(options = {}) {
  return listPublishedIntents()
    .map((intent) => {
      const slug = String(intent.slug || intent.intentSlug || "").trim();
      if (!slug) return null;
      return {
        pathname: toAbsolutePublicUrl(`/intents/${slug}`, options),
        lastmod: formatLastmod(intent.publishedAt || intent.updatedAt || intent.fetchedAt),
        changefreq: "weekly",
        priority: "0.75",
      };
    })
    .filter(Boolean);
}

function buildIntentSitemap(options = {}) {
  return buildUrlsetXml(buildIntentSitemapEntries(options));
}

// The indexable domain set (the seo-tier gate), with lastmod. Kept for the
// tier checks and scripts; it is not served in any sitemap.
function buildIndexedDomainSitemapEntries(options = {}) {
  const metadataBaseUrl = options.metadataBaseUrl || toAbsolutePublicUrl("/", options).replace(/\/$/, "");
  return listSitemapCandidates({ metadataBaseUrl })
    .map((record) => {
      if (!record.slug) return null;
      const pathname = `/domains/${record.slug}`;
      if (pathname.includes("?") || String(record.canonicalUrl || "").includes("?")) return null;
      return {
        pathname: toAbsolutePublicUrl(pathname, options),
        lastmod: resolveDomainLastmod(record),
        changefreq: "weekly",
        priority: "0.7",
      };
    })
    .filter(Boolean);
}

function buildIndexedDomainSitemap(options = {}) {
  return buildUrlsetXml(buildIndexedDomainSitemapEntries(options));
}

const CHILD_ENTRY_BUILDERS = {
  "/sitemap-core.xml": buildCoreSitemapEntries,
  "/sitemap-intents.xml": buildIntentSitemapEntries,
  ...Object.fromEntries(LOCALES.map((locale) => [`/sitemap-${locale}.xml`, (options) => buildLocaleSitemapEntries(locale, options)])),
};

function buildSitemapXml(options = {}) {
  return buildSitemapIndex(options);
}

function buildRobotsTxt(options = {}) {
  const sitemapUrl = toAbsolutePublicUrl("/sitemap.xml", options);
  return `User-agent: *\nAllow: /\nSitemap: ${sitemapUrl}\n`;
}

function resolveSitemapResponse(pathname, options = {}) {
  switch (pathname) {
    case "/sitemap.xml":
      return buildSitemapIndex(options);
    case "/sitemap-core.xml":
      return buildCoreSitemap(options);
    case "/sitemap-intents.xml":
      return buildIntentSitemap(options);
    case "/sitemap-es.xml":
    case "/sitemap-pt-br.xml":
    case "/sitemap-de.xml":
      return buildUrlsetXml(CHILD_ENTRY_BUILDERS[pathname](options));
    case "/sitemap-domains-indexed.xml":
      // Retired from the index; an empty urlset so it asks for no domain pages.
      return buildUrlsetXml([]);
    default:
      return null;
  }
}

module.exports = {
  LOCALE_SITEMAP_PATHS,
  buildLocaleSitemapEntries,
  buildCoreSitemapEntries,
  listAnswerSitemapEntries,
  SITEMAP_INDEX_CHILDREN,
  getCoreSitemapPaths,
  getIntentSitemapPaths,
  getIndexedDomainSitemapPaths,
  buildStableSitemapPaths,
  buildSitemapIndex,
  buildCoreSitemap,
  buildIntentSitemap,
  buildIndexedDomainSitemap,
  buildSitemapXml,
  buildRobotsTxt,
  resolveSitemapResponse,
  resolveDomainLastmod,
  formatLastmod,
  listBlogSitemapEntries,
};
