// The homepage (index.html with the shared chrome, guide links, posts and discovery head tags).
const fs = require("fs");
const path = require("path");
const { applySiteTokens, escapeHtml } = require("../site-identity");
const { renderSiteHeader, renderSiteFooter, SITE_CHROME_STYLES } = require("./site-layout");
const { renderHomeGuideItems, renderHomePostsSection, renderHomeAnswersSection, renderHomeAuctionsSection } = require("./home-guides");
const { injectHomeDiscovery } = require("./data-feed-landing");
const { DEFAULT_PUBLIC_BASE_URL } = require("../public-url");

const INDEX_HTML = path.join(__dirname, "..", "..", "index.html");

function renderHomePage(metadataBaseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const filled = applySiteTokens(fs.readFileSync(INDEX_HTML, "utf8"))
    .replace("<!--SITE_CHROME_STYLES-->", SITE_CHROME_STYLES)
    .replace("<!--SITE_HEADER-->", renderSiteHeader("/"))
    .replace("<!--SITE_FOOTER-->", renderSiteFooter())
    .replace("<!--HOME_GUIDE_LINKS-->", () => renderHomeGuideItems())
    .replace("<!--HOME_POSTS-->", () => renderHomePostsSection())
    .replace("<!--HOME_ANSWERS-->", () => renderHomeAnswersSection())
    .replace("<!--HOME_AUCTIONS-->", () => renderHomeAuctionsSection());
  const html = injectHomeDiscovery(filled, metadataBaseUrl, "/");
  if (/<link[^>]+rel=["']canonical["']/i.test(html)) return html;
  return html.replace("</head>", `    <link rel="canonical" href="${escapeHtml(`${metadataBaseUrl}/`)}" />\n  </head>`);
}

module.exports = { renderHomePage };
