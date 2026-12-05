// "Related articles" lists on guide pages and the homepage, driven by topic
// maps. A page links to the approved posts that share its topics, ranked by
// how early the shared topics appear in the page's own topic list.
const { listPublishedPosts, blogPostPath } = require("./posts");

const MIN_RELATED = 2;
const MAX_RELATED = 5;

// Post slug -> topics. Every post in server/blog/posts.js needs an entry
// (tests/related-articles.test.js checks this).
const POST_TOPICS = {
  "which-backorder-service-to-use": ["backorder"],
  "should-you-backorder-check-rdap-status": ["backorder", "drop-timing", "rdap-status"],
  "buying-an-expired-domain-auctions-age-spam": ["auction", "due-diligence"],
  "find-expiring-domains-before-they-drop": ["auction", "drop-timing", "rdap-status"],
  "redemption-period-by-extension": ["redemption", "drop-timing"],
  "domain-expired-what-to-do-today": ["owner-expiry", "redemption"],
  "stop-domain-expiring-by-accident": ["owner-expiry"],
  "dropping-domain-catch-rates": ["backorder", "drop-timing"],
};

// Page key (guide slug, or "/" for the homepage) -> topics, most relevant first.
const PAGE_TOPICS = {
  "/": ["backorder", "auction", "drop-timing", "redemption", "owner-expiry", "due-diligence"],
  "what-is-a-domain-backorder": ["backorder", "drop-timing"],
  "how-do-expired-domain-auctions-work": ["auction", "drop-timing"],
  "how-to-check-an-expired-domain-before-bidding": ["due-diligence", "auction", "rdap-status"],
  "do-expired-domains-keep-their-backlinks": ["due-diligence", "auction"],
  "should-i-bid-on-a-domain-with-low-bid-count": ["auction", "due-diligence"],
  "what-is-a-reserve-price-in-a-domain-auction": ["auction", "due-diligence"],
  "expired-domain-vs-new-domain": ["due-diligence", "auction"],
  "how-to-estimate-a-fair-bid-for-an-expired-domain": ["auction", "backorder"],
  "expired-domains-backorder-guide": ["backorder", "drop-timing", "redemption", "auction"],
};

function scorePost(pageTopics, postTopics) {
  return pageTopics.reduce((score, topic, index) => (postTopics.includes(topic) ? score + (pageTopics.length - index) : score), 0);
}

/**
 * Approved posts related to a page, as { slug, title, path }, best match first.
 * Drafts are never linked, whatever the environment.
 */
function relatedPostsFor(pageKey, posts = listPublishedPosts()) {
  const pageTopics = PAGE_TOPICS[pageKey];
  if (!pageTopics) return [];
  return posts
    .filter((post) => post.status === "approved")
    .map((post, order) => ({ post, order, score: scorePost(pageTopics, POST_TOPICS[post.slug] || []) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, MAX_RELATED)
    .map(({ post }) => ({ slug: post.slug, title: post.title, path: blogPostPath(post.slug) }));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The list items, or "" when the page has no related posts. */
function renderRelatedArticleItems(pageKey, posts) {
  return relatedPostsFor(pageKey, posts)
    .map((item) => `<li><a href="${escapeHtml(item.path)}">${escapeHtml(item.title)}</a></li>`)
    .join("");
}

/** A "Related articles" section for the homepage (no section when nothing matches). */
function renderRelatedArticlesSection(pageKey, posts) {
  const items = renderRelatedArticleItems(pageKey, posts);
  if (!items) return "";
  return `<section aria-labelledby="related-articles">
        <h2 id="related-articles">Related articles</h2>
        <ul>${items}</ul>
        <p><a href="/blog">All articles</a></p>
      </section>`;
}

module.exports = {
  MIN_RELATED,
  MAX_RELATED,
  POST_TOPICS,
  PAGE_TOPICS,
  relatedPostsFor,
  renderRelatedArticleItems,
  renderRelatedArticlesSection,
};
