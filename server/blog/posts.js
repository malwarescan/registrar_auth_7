// Post registry for /blog. Drafts are visible outside production or with
// BLOG_PREVIEW=1; production serves approved posts only.
const { SOURCES, newestChecked, isOwnerUrl } = require("./store");

const BLOG_PATH = "/blog";

/** @type {import("./types").BlogPost[]} Newest first by datePublished, then title. */
const BLOG_POSTS = [
  require("./posts/buying-an-expired-domain-auctions-age-spam"),
  require("./posts/domain-expired-what-to-do-today"),
  require("./posts/dropping-domain-catch-rates"),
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

/** "[label](https://www.namesilo.com/...)" becomes "label": the page is named, not linked. */
function unlinkOwner(text) {
  return String(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) => (isOwnerUrl(href) ? label : all));
}

/** Every text field of a block with owner links unlinked. */
function unlinkBlock(block) {
  switch (block.type) {
    case "p":
      return { ...block, text: unlinkOwner(block.text) };
    case "list":
      return { ...block, items: block.items.map(unlinkOwner) };
    case "table":
      return { ...block, caption: unlinkOwner(block.caption), rows: block.rows.map((row) => row.map(unlinkOwner)) };
    case "faq":
      return { ...block, items: block.items.map((item) => ({ ...item, answer: unlinkOwner(item.answer) })) };
    default:
      return block;
  }
}

/**
 * The post with its body built from the store, its source records and dateModified.
 * Posts link NameSilo, saw.com and catch.club pages only when flagged linkOwner;
 * otherwise those pages are named in plain text and their sources carry linked: false.
 */
function renderPost(post) {
  const { build, ...meta } = post;
  const linkOwner = post.linkOwner === true;
  const built = build();
  const body = linkOwner ? built : { ...built, lead: built.lead.map(unlinkOwner), blocks: built.blocks.map(unlinkBlock) };
  const sources = body.sources.map((key) => {
    if (!SOURCES[key]) throw new Error(`${post.slug} cites unknown source ${key}`);
    return { key, ...SOURCES[key], linked: linkOwner || !isOwnerUrl(SOURCES[key].url) };
  });
  // Never "updated" before it was published; otherwise the newest source check it depends on.
  const dateModified = [newestChecked(body.sources), post.datePublished].sort().at(-1);
  return { ...meta, linkOwner, ...body, sources, dateModified, path: blogPostPath(post.slug) };
}

function getPost(slug, includeDrafts = blogPreview()) {
  const post = listPosts(includeDrafts).find((item) => item.slug === slug);
  return post ? renderPost(post) : null;
}

module.exports = { unlinkOwner, BLOG_PATH, BLOG_POSTS, blogPreview, listPosts, listPublishedPosts, blogPostPath, renderPost, getPost };
