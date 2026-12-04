// Post registry for /blog. Drafts are visible outside production or with
// BLOG_PREVIEW=1; production serves approved posts only.
const { SOURCES, newestChecked } = require("./store");

const BLOG_PATH = "/blog";

/** @type {import("./types").BlogPost[]} Newest first by datePublished, then title. */
const BLOG_POSTS = [
  require("./posts/buying-an-expired-domain-auctions-age-spam"),
  require("./posts/domain-expired-what-to-do-today"),
  require("./posts/find-expiring-domains-before-they-drop"),
  require("./posts/redemption-period-by-extension"),
  require("./posts/should-you-backorder-check-rdap-status"),
  require("./posts/stop-domain-expiring-by-accident"),
  require("./posts/which-backorder-service-to-use"),
].sort((a, b) => b.datePublished.localeCompare(a.datePublished) || a.title.localeCompare(b.title));

function isProduction() {
  return (
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.RAILWAY_ENVIRONMENT_NAME) ||
    Boolean(process.env.RAILWAY_PROJECT_ID)
  );
}

function blogPreview() {
  return process.env.BLOG_PREVIEW === "1" || !isProduction();
}

function listPosts(includeDrafts = blogPreview()) {
  return BLOG_POSTS.filter((post) => includeDrafts || post.status === "approved");
}

/** Approved posts only: what the sitemap and the public index advertise. */
function listPublishedPosts() {
  return listPosts(false);
}

function blogPostPath(slug) {
  return `${BLOG_PATH}/${slug}`;
}

/** The post with its body built from the store, its source records and dateModified. */
function renderPost(post) {
  const { build, ...meta } = post;
  const body = build();
  const sources = body.sources.map((key) => {
    if (!SOURCES[key]) throw new Error(`${post.slug} cites unknown source ${key}`);
    return { key, ...SOURCES[key] };
  });
  // Never "updated" before it was published; otherwise the newest source check it depends on.
  const dateModified = [newestChecked(body.sources), post.datePublished].sort().at(-1);
  return { ...meta, ...body, sources, dateModified, path: blogPostPath(post.slug) };
}

function getPost(slug, includeDrafts = blogPreview()) {
  const post = listPosts(includeDrafts).find((item) => item.slug === slug);
  return post ? renderPost(post) : null;
}

module.exports = { BLOG_PATH, BLOG_POSTS, blogPreview, listPosts, listPublishedPosts, blogPostPath, renderPost, getPost };
