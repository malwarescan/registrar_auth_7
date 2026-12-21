// Homepage crawl paths: links to every guide and every approved /blog post,
// rendered on the server from the guide and post registries so new entries
// appear on the homepage without editing index.html.
const { GUIDES, HUBS } = require("../guides/guide-content");
const { listPublishedPosts, blogPostPath, BLOG_PATH } = require("../blog/posts");
const { listAnswers } = require("../answers/answers-content");
const { SUB_HUBS, hubPath } = require("./auction-hubs");

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Every guide, hub pages first, as { slug, label, path }. */
function homeGuideLinks() {
  return [...HUBS, ...GUIDES].map((guide) => ({ slug: guide.slug, label: guide.question, path: `/guides/${guide.slug}` }));
}

/** Every approved post, newest first (registry order), as { slug, label, path }. Drafts are never linked. */
function homePostLinks(posts = listPublishedPosts()) {
  return posts
    .filter((post) => post.status === "approved")
    .map((post) => ({ slug: post.slug, label: post.title, path: blogPostPath(post.slug) }));
}

function renderItems(links) {
  return links.map((item) => `<li><a href="${escapeHtml(item.path)}">${escapeHtml(item.label)}</a></li>`).join("\n          ");
}

/** The <li> items for the homepage guide list. */
function renderHomeGuideItems() {
  return renderItems(homeGuideLinks());
}

/** The homepage list of every approved blog post, plus a link to /blog. */
function renderHomePostsSection(posts) {
  const links = homePostLinks(posts);
  if (!links.length) return "";
  return `<nav aria-labelledby="home-blog-posts">
        <h2 id="home-blog-posts"><a href="${BLOG_PATH}">Blog posts</a></h2>
        <ul>
          ${renderItems(links)}
        </ul>
        <p><a href="${BLOG_PATH}">All blog posts</a></p>
      </nav>`;
}

/** Every /answers page, in registry order, as { slug, label, path }. */
function homeAnswerLinks() {
  return listAnswers().map((answer) => ({ slug: answer.slug, label: answer.question, path: `/answers/${answer.slug}` }));
}

/** The homepage list of every short answer page, plus a link to /answers. */
function renderHomeAnswersSection() {
  const links = homeAnswerLinks();
  if (!links.length) return "";
  return `<nav aria-labelledby="home-answers">
        <h2 id="home-answers"><a href="/answers">Expired domain questions, answered</a></h2>
        <ul>
          ${renderItems(links)}
        </ul>
        <p><a href="/answers">All answers</a></p>
      </nav>`;
}

/** The homepage links to /auctions and its filtered views (.com, with bids, real-word names). */
function renderHomeAuctionsSection() {
  const links = Object.values(SUB_HUBS).map((hub) => ({ slug: hub.slug, label: hub.shortTitle, path: hubPath(hub.slug) }));
  return `<nav aria-labelledby="home-auctions">
        <h2 id="home-auctions"><a href="/auctions">Running expired domain auctions</a></h2>
        <ul>
          ${renderItems(links)}
        </ul>
      </nav>`;
}

module.exports = {
  homeGuideLinks,
  homePostLinks,
  homeAnswerLinks,
  renderHomeGuideItems,
  renderHomePostsSection,
  renderHomeAnswersSection,
  renderHomeAuctionsSection,
};
