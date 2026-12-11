// No table cell prints a missing fact as filler text ("Not verified", "Not
// listed", "Not stated", "No record", "Not published", ...): a missing fact
// is a blank cell, and /methodology/ says once what a blank cell means.
// Covers every guide, answer and blog post, as HTML and as the .md copy (the
// PDF reports are printed from the same HTML). Verbatim quotes in
// <blockquote> or <q> are left out of the check. The site has one locale (en).
const test = require("node:test");
const assert = require("node:assert/strict");

const { FILLER_PATTERN, BLANK_CELL_NOTE, blankFiller } = require("../server/blank-cell");
const { listGuideSlugs } = require("../server/guides/guide-content");
const { renderGuidePage, renderGuideMarkdown } = require("../server/renderers/guides-renderer");
const { listAnswers } = require("../server/answers/answers-content");
const { renderAnswerPage, renderAnswerMarkdown } = require("../server/renderers/answers-renderer");
const { listPosts } = require("../server/blog/posts");
const { renderBlogPostPage, renderBlogMarkdown } = require("../server/renderers/blog-renderer");
const { renderMethodologyPage } = require("../server/renderers/site-pages");

const BASE = "https://urlsnatcher.com";

const decode = (text) => text.replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Text of every <td>/<th> in the HTML, with quoted source text removed. */
function htmlCells(html) {
  return [...html.matchAll(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/gi)].map((match) =>
    decode(match[2].replace(/<blockquote[\s\S]*?<\/blockquote>|<q\b[\s\S]*?<\/q>/gi, "").replace(/<[^>]+>/g, "")).trim()
  );
}

/** Cells of every Markdown table row (lines starting with "|"). */
function markdownCells(markdown) {
  return markdown
    .split("\n")
    .filter((line) => /^\s*\|/.test(line))
    .flatMap((line) => line.replace(/\\\|/g, "").split("|").map((cell) => cell.trim()));
}

function pages() {
  const out = [];
  for (const slug of listGuideSlugs()) out.push({ path: `/guides/${slug}`, html: renderGuidePage(slug, BASE), md: renderGuideMarkdown(slug, BASE) });
  for (const answer of listAnswers()) out.push({ path: `/answers/${answer.slug}`, html: renderAnswerPage(answer.slug, BASE), md: renderAnswerMarkdown(answer.slug, BASE) });
  for (const post of listPosts(false)) out.push({ path: `/blog/${post.slug}`, html: renderBlogPostPage(post.slug, BASE), md: renderBlogMarkdown(post.slug, BASE) });
  return out;
}

test("blankFiller turns a filler-only cell into a blank and leaves sourced text alone", () => {
  for (const filler of ["Not verified", "not listed", "Not stated.", "No record", "Not published", "Not disclosed", "Unverified"]) assert.equal(blankFiller(filler), "", filler);
  assert.equal(blankFiller("$99.00, registration included"), "$99.00, registration included");
  assert.equal(blankFiller(""), "");
});

test("no table cell in any guide, answer or blog post (HTML or .md) contains filler text", () => {
  const all = pages();
  assert.ok(all.length >= 20, `only ${all.length} pages checked`);
  let tables = 0;
  for (const page of all) {
    const cells = htmlCells(page.html);
    if (cells.length) tables += 1;
    for (const cell of cells) assert.doesNotMatch(cell, FILLER_PATTERN, `${page.path}: cell "${cell.slice(0, 120)}"`);
    for (const cell of markdownCells(page.md)) assert.doesNotMatch(cell, FILLER_PATTERN, `${page.path}.md: cell "${cell.slice(0, 120)}"`);
  }
  assert.ok(tables >= 15, `only ${tables} pages with tables`);
});

test("the backorder guide's short-version table shows blanks, not filler, for unknown values", () => {
  const html = renderGuidePage("what-is-a-domain-backorder", BASE);
  const table = html.match(/<th scope="col">Platform<\/th>[\s\S]*?<\/table>/);
  assert.ok(table, "short-version table present");
  assert.match(table[0], /<td><\/td>/);
  assert.doesNotMatch(table[0], FILLER_PATTERN);
});

test("methodology states once what a blank cell means", () => {
  const html = renderMethodologyPage(BASE);
  assert.equal(BLANK_CELL_NOTE, "A blank cell means no source we could read states it.");
  assert.equal(html.split(BLANK_CELL_NOTE).length - 1, 1);
});
