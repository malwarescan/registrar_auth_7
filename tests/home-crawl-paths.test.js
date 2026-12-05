// Crawl paths from the homepage: the served HTML of / links every approved
// /blog post and every guide (from the registries), and the header links /blog.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { spawn } = require("child_process");
const { listPublishedPosts, blogPostPath } = require("../server/blog/posts");
const { GUIDES, HUBS } = require("../server/guides/guide-content");

const ROOT = path.join(__dirname, "..");
const PORT = 4300 + Math.floor(Math.random() * 600);

let server;
let homepage;

test.before(async () => {
  server = spawn(process.execPath, ["server.js"], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  const deadline = Date.now() + 15000;
  for (;;) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/`);
      assert.equal(res.status, 200);
      homepage = await res.text();
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
});

test.after(() => {
  if (server) server.kill();
});

const escapeHtml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

test("homepage HTML links every approved post by title, newest first, plus /blog", () => {
  const posts = listPublishedPosts();
  assert.ok(posts.length > 0);
  const positions = posts.map((post) => {
    const anchor = `<a href="${blogPostPath(post.slug)}">${escapeHtml(post.title)}</a>`;
    const index = homepage.indexOf(anchor);
    assert.ok(index >= 0, `homepage does not link ${post.slug} with its title`);
    return index;
  });
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "posts are not newest first");
  assert.match(homepage, /<main>[\s\S]*<a href="\/blog">[\s\S]*<\/main>/);
  assert.doesNotMatch(homepage, /<!--HOME_(POSTS|GUIDE_LINKS)-->/);
});

test("homepage HTML links every guide and hub page", () => {
  for (const guide of [...HUBS, ...GUIDES]) {
    assert.ok(homepage.includes(`href="/guides/${guide.slug}"`), `homepage does not link guide ${guide.slug}`);
  }
});

test("homepage header links /blog", () => {
  const header = homepage.match(/<header[\s\S]*?<\/header>/);
  assert.ok(header, "homepage has no header");
  assert.match(header[0], /<a href="\/blog"[^>]*>Blog<\/a>/);
  const footer = homepage.match(/<footer[\s\S]*?<\/footer>/);
  assert.match(footer[0], /<a href="\/blog">Blog<\/a>/);
});
