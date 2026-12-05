// "Related articles" on guides and the homepage: driven by the topic maps in
// server/blog/related-articles.js, and only approved, live posts are linked.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { BLOG_POSTS, listPublishedPosts } = require("../server/blog/posts");
const { listGuideSlugs } = require("../server/guides/guide-content");
const {
  MIN_RELATED,
  MAX_RELATED,
  POST_TOPICS,
  PAGE_TOPICS,
  relatedPostsFor,
  renderRelatedArticlesSection,
} = require("../server/blog/related-articles");
const { renderGuidePage } = require("../server/renderers/guides-renderer");
const { renderSiteHeader, renderSiteFooter } = require("../server/renderers/site-layout");

const BASE = "https://urlsnatcher.com";
const blogHrefs = (html) => [...html.matchAll(/href="(\/blog\/[^"#]+)"/g)].map((match) => match[1]);
const relatedSection = (html) => {
  const match = html.match(/<h2 id="related-articles">Related articles<\/h2>\s*<ul>([\s\S]*?)<\/ul>/);
  return match ? match[1] : "";
};

test("every post and every guide has a topic entry, and every entry is real", () => {
  const postSlugs = BLOG_POSTS.map((post) => post.slug);
  assert.deepEqual(Object.keys(POST_TOPICS).sort(), [...postSlugs].sort());
  const guideSlugs = listGuideSlugs();
  for (const slug of guideSlugs) assert.ok(PAGE_TOPICS[slug], `guide ${slug} has no topics`);
  for (const key of Object.keys(PAGE_TOPICS)) {
    assert.ok(key === "/" || guideSlugs.includes(key), `PAGE_TOPICS has unknown page ${key}`);
  }
});

test("every guide and the homepage link 2-5 approved, live posts", () => {
  const live = new Set(listPublishedPosts().map((post) => post.slug));
  for (const key of Object.keys(PAGE_TOPICS)) {
    const related = relatedPostsFor(key);
    assert.ok(related.length >= MIN_RELATED && related.length <= MAX_RELATED, `${key}: ${related.length} related posts`);
    for (const item of related) {
      assert.ok(live.has(item.slug), `${key} links ${item.slug}, which is not an approved post`);
      assert.equal(BLOG_POSTS.find((post) => post.slug === item.slug).status, "approved");
    }
    assert.equal(new Set(related.map((item) => item.slug)).size, related.length, `${key} repeats a post`);
  }
});

test("drafts are never linked, even in preview", () => {
  const withDraft = BLOG_POSTS.map((post) => (post.slug === "which-backorder-service-to-use" ? { ...post, status: "draft" } : post));
  const related = relatedPostsFor("what-is-a-domain-backorder", withDraft);
  assert.equal(related.some((item) => item.slug === "which-backorder-service-to-use"), false);
  assert.ok(related.length > 0);
});

test("topic matching: backorder guides link backorder posts, auction guides link auction posts", () => {
  const slugs = (key) => relatedPostsFor(key).map((item) => item.slug);
  const backorder = slugs("what-is-a-domain-backorder");
  assert.ok(backorder.includes("which-backorder-service-to-use"));
  assert.ok(backorder.includes("should-you-backorder-check-rdap-status"));
  const auctions = slugs("how-do-expired-domain-auctions-work");
  assert.ok(auctions.includes("buying-an-expired-domain-auctions-age-spam"));
  assert.ok(auctions.includes("find-expiring-domains-before-they-drop"));
});

test("rendered guide pages carry the related articles with post titles", () => {
  for (const slug of listGuideSlugs()) {
    const html = renderGuidePage(slug, BASE, { auctionData: null });
    const section = relatedSection(html);
    assert.ok(section, `${slug} has no Related articles section`);
    const expected = relatedPostsFor(slug);
    assert.deepEqual(blogHrefs(section), expected.map((item) => item.path), slug);
    for (const item of expected) {
      const title = item.title.replace(/&/g, "&amp;").replace(/'/g, "&#39;");
      assert.ok(section.includes(`>${title}</a>`), `${slug} does not use the title of ${item.slug}`);
    }
  }
});

test("homepage template lists every post (not a related subset) and the related section still renders", () => {
  const template = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  // The homepage links every approved post (tests/home-crawl-paths.test.js), so it has no related subset.
  assert.ok(template.includes("<!--HOME_POSTS-->"));
  assert.ok(!template.includes("<!--RELATED_ARTICLES-->"));
  const section = renderRelatedArticlesSection("/");
  assert.deepEqual(blogHrefs(section), relatedPostsFor("/").map((item) => item.path));
  assert.equal(renderRelatedArticlesSection("/not-a-page"), "");
});

test("/blog is linked from the main navigation and the footer", () => {
  assert.match(renderSiteHeader("/"), /<a href="\/blog">Blog<\/a>/);
  assert.match(renderSiteFooter(), /<a href="\/blog">Blog<\/a>/);
});

test("core sitemap lists /blog and every approved post with a real lastmod", () => {
  const { buildCoreSitemap } = require("../server/sitemap");
  const xml = buildCoreSitemap({ isProduction: true });
  const lastmodOf = (pathname) => {
    const match = xml.match(new RegExp(`<loc>${BASE}${pathname}</loc><lastmod>([^<]+)</lastmod>`));
    return match ? match[1] : null;
  };
  const published = listPublishedPosts();
  assert.equal(published.length, BLOG_POSTS.filter((post) => post.status === "approved").length);
  for (const pathname of ["/blog", ...published.map((post) => `/blog/${post.slug}`)]) {
    const lastmod = lastmodOf(pathname);
    assert.match(String(lastmod), /^\d{4}-\d{2}-\d{2}/, `${pathname} missing or undated in the sitemap`);
  }
  assert.doesNotMatch(xml, /\/domains\//);
});
