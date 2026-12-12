// English source and localized output for every enabled path (server.js serves these; the i18n gates
// render them directly).
const { renderHomePage } = require("../renderers/home-page");
const { renderGuideMarkdown, renderGuidePage } = require("../renderers/guides-renderer");
const { renderBlogMarkdown, renderBlogPostPage } = require("../renderers/blog-renderer");
const { cleanPath, isEnabled, markdownPathFor } = require("./config");
const { annotateEnglishPage, localizePage } = require("./page");
const { localizeMarkdown } = require("./markdown");

function renderEnglishSource(path, site) {
  const clean = cleanPath(path);
  if (clean === "/") return renderHomePage(site);
  let m = clean.match(/^\/guides\/([^/]+)$/);
  if (m) return renderGuidePage(m[1], site);
  m = clean.match(/^\/blog\/([^/]+)$/);
  if (m) return renderBlogPostPage(m[1], site);
  return null;
}

function renderEnglishMarkdownSource(path, site) {
  const clean = cleanPath(path);
  let m = clean.match(/^\/guides\/([^/]+)$/);
  if (m) return renderGuideMarkdown(m[1], site);
  m = clean.match(/^\/blog\/([^/]+)$/);
  if (m) return renderBlogMarkdown(m[1], site);
  return null;
}

/** The English page as served (with its hreflang cluster when it has translations). */
function renderEnglish(path, site) {
  const html = renderEnglishSource(path, site);
  return html ? annotateEnglishPage(html, { path: cleanPath(path), site }) : null;
}

function renderLocalized(locale, path, site) {
  if (!isEnabled(path, locale)) return null;
  const html = renderEnglishSource(path, site);
  return html ? localizePage(html, { locale, path: cleanPath(path), site }) : null;
}

function renderLocalizedMarkdown(locale, path, site) {
  if (!isEnabled(path, locale) || !markdownPathFor(path)) return null;
  const md = renderEnglishMarkdownSource(path, site);
  return md ? localizeMarkdown(md, { locale, path: cleanPath(path), site }) : null;
}

module.exports = { renderEnglish, renderEnglishSource, renderEnglishMarkdownSource, renderLocalized, renderLocalizedMarkdown };
