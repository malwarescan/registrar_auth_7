// Homepage crawl paths: links to every guide and every approved /blog post,
// rendered on the server from the guide and post registries so new entries
// appear on the homepage without editing index.html.
const { GUIDES, HUBS } = require("../guides/guide-content");
const { listPublishedPosts, blogPostPath, BLOG_PATH } = require("../blog/posts");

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

module.exports = { homeGuideLinks, homePostLinks, renderHomeGuideItems, renderHomePostsSection };
