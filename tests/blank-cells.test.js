// No table cell prints a missing fact as filler text ("Not verified", "Not
// listed", "Not stated", "No record", "Not published", ...): a missing fact
// is a blank cell, and /methodology/ says once what a blank cell means.
// Covers every guide, answer and blog post, as HTML and as the .md copy (the
// PDF reports are printed from the same HTML). Verbatim quotes in
// <blockquote> or <q> are left out of the check. The site has one locale (en).
// Body prose, FAQs and meta are checked for the same lack phrases further down.
const test = require("node:test");
const assert = require("node:assert/strict");

const fs = require("node:fs");
const path = require("node:path");
const { FILLER_PATTERN, BLANK_CELL_NOTE, LACK_PATTERN, blankFiller } = require("../server/blank-cell");
const { listGuideSlugs } = require("../server/guides/guide-content");
const { renderGuidePage, renderGuideMarkdown, renderGuidesIndexPage } = require("../server/renderers/guides-renderer");
const { listAnswers } = require("../server/answers/answers-content");
const { renderAnswerPage, renderAnswerMarkdown, renderAnswersIndexPage } = require("../server/renderers/answers-renderer");
const { listPosts } = require("../server/blog/posts");
const { renderBlogPostPage, renderBlogMarkdown, renderBlogIndexPage } = require("../server/renderers/blog-renderer");
const { renderMethodologyPage, renderAboutPage } = require("../server/renderers/site-pages");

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
  assert.equal(BLANK_CELL_NOTE, "A cell is filled only from a source that states the value, with the date it was checked.");
  assert.equal(html.split(BLANK_CELL_NOTE).length - 1, 1);
});

// Lack phrases in body prose, FAQs, titles, meta and JSON-LD. The whole page is
// checked (head included), minus verbatim source quotes in <blockquote>/<q>
// and the one methodology line that says what a blank cell means.
const PROSE_ALLOW = [BLANK_CELL_NOTE];

function lackHits(text) {
  let rest = decode(text.replace(/<blockquote[\s\S]*?<\/blockquote>|<q\b[\s\S]*?<\/q>/gi, " "));
  for (const allowed of PROSE_ALLOW) rest = rest.split(allowed).join(" ");
  return [...rest.matchAll(LACK_PATTERN)].map((match) => rest.slice(Math.max(0, match.index - 80), match.index + 40).replace(/\s+/g, " "));
}

test("the lack-phrase check catches prose, FAQ and meta uses and skips quotes and the methodology line", () => {
  assert.equal(lackHits("<p>Its restore fee is Not verified.</p>").length, 1);
  assert.equal(lackHits('<meta name="description" content="Terms not stated." />').length, 1);
  assert.equal(lackHits('{"@type":"Answer","text":"No record on its pages."}').length, 1);
  assert.equal(lackHits("<p>Each service's cutoff is not checked.</p>").length, 1);
  assert.equal(lackHits("<blockquote>Price not published by the registry.</blockquote><q>not verified</q>").length, 0);
  assert.equal(lackHits(`<p>${BLANK_CELL_NOTE}</p>`).length, 0);
});

test("no guide, answer, blog post, index, site page or llms.txt describes a company by what it does not state", () => {
  const all = [
    ...pages().flatMap((page) => [{ path: page.path, text: page.html }, { path: `${page.path}.md`, text: page.md }]),
    { path: "/guides", text: renderGuidesIndexPage(BASE) },
    { path: "/answers", text: renderAnswersIndexPage(BASE) },
    { path: "/blog", text: renderBlogIndexPage(BASE) },
    { path: "/methodology", text: renderMethodologyPage(BASE) },
    { path: "/about", text: renderAboutPage(BASE) },
    { path: "/llms.txt", text: fs.readFileSync(path.join(__dirname, "..", "llms.txt"), "utf8") },
  ];
  assert.ok(all.length >= 45, `only ${all.length} documents checked`);
  const hits = all.flatMap((doc) => lackHits(doc.text).map((hit) => `${doc.path}: ...${hit}...`));
  assert.deepEqual(hits, []);
});

// Owner rule (2026-12-14): no page says a company blocked our fetch, did not state something, or that a
// fact is "Not verified"/"Not on this page". Covers every English document and the es, pt-BR and de catalogs.
const FETCH_BLOCK = /HTTP 403|bot challenge|not bypassed|refused our request|could not verify|does not state|doesn['’]t say|without saying|without naming|does not name|Not on this page|did not load|could not load|(page|FAQ|site) gives no|we could not\b(?! (confirm|re-fetch))|pages we could read|periods stated\)|which we did not find|state no (pending|update|\.de)|antibots|antirrobô|Bot-Abfrage|umgangen|no se eludió|não contornad/i;
test("no fetch-block or 'did not state' wording about a company in any page, llms.txt or translation (2026-12-14)", () => {
  const docs = [
    ...pages().flatMap((page) => [{ path: page.path, text: page.html }, { path: `${page.path}.md`, text: page.md }]),
    { path: "/guides", text: renderGuidesIndexPage(BASE) },
    { path: "/answers", text: renderAnswersIndexPage(BASE) },
    { path: "/blog", text: renderBlogIndexPage(BASE) },
    { path: "/methodology", text: renderMethodologyPage(BASE) },
    { path: "/llms.txt", text: fs.readFileSync(path.join(__dirname, "..", "llms.txt"), "utf8") },
    ...["es", "pt-br", "de"].map((locale) => ({ path: `i18n/${locale}.json`, text: fs.readFileSync(path.join(__dirname, "..", "server", "i18n", "content", `${locale}.json`), "utf8") })),
  ];
  const hits = docs.flatMap((doc) => {
    const text = decode(doc.text.replace(/<blockquote[\s\S]*?<\/blockquote>|<q\b[\s\S]*?<\/q>/gi, " "));
    const match = text.match(new RegExp(`.{0,80}(?:${FETCH_BLOCK.source}).{0,40}`, "i"));
    return match ? [`${doc.path}: ...${match[0]}...`] : [];
  });
  assert.deepEqual(hits, []);
});
test("the fetch-block pattern catches the 2026-12-14 wordings and leaves real facts alone", () => {
  for (const s of ["Not on this page: NameSilo's auction FAQ gives no restore price", "SnapNames: FAQ (returned HTTP 403 to our requests on 2026-12-03; not bypassed)", "its price list did not load for us", "respondió con un desafío antibots"]) assert.match(s, FETCH_BLOCK, s);
  for (const s of ["A domain backorder gives no timing guarantee", "Park.io does not list .com"]) assert.doesNotMatch(s, FETCH_BLOCK, s);
});

// Owner rule (2026-12-15): no disclosure line and no lack wording anywhere a reader sees it: every English
// page and .md copy, every es/pt-BR/de page and .md copy, llms.txt and the auction detail card. Sentences
// state only what is known; a fact no source states is a blank cell (never "Not verified").
const CLEAN_2026_12_15 = /Disclosure|guide-disclosure|blog-disclosure|Nota de transparencia|Nota de transparência|Transparenzhinweis|Not verified|Not on the pages|not stated|does not say|could not|could read|HTTP 403/i;
test("no disclosure line or lack wording in any English or translated page, Markdown copy or llms.txt (2026-12-15)", () => {
  const { ENABLED_ROUTES } = require("../server/i18n/config");
  const { renderLocalized, renderLocalizedMarkdown } = require("../server/i18n/routes");
  const docs = [
    ...pages().flatMap((page) => [{ path: page.path, text: page.html }, { path: `${page.path}.md`, text: page.md }]),
    { path: "/guides", text: renderGuidesIndexPage(BASE) },
    { path: "/answers", text: renderAnswersIndexPage(BASE) },
    { path: "/blog", text: renderBlogIndexPage(BASE) },
    { path: "/methodology", text: renderMethodologyPage(BASE) },
    { path: "/about", text: renderAboutPage(BASE) },
    { path: "/llms.txt", text: fs.readFileSync(path.join(__dirname, "..", "llms.txt"), "utf8") },
  ];
  for (const [locale, routes] of Object.entries(ENABLED_ROUTES)) {
    for (const route of routes) {
      const html = renderLocalized(locale, route, BASE);
      const md = renderLocalizedMarkdown(locale, route, BASE);
      if (html) docs.push({ path: `/${locale}${route}`, text: typeof html === "string" ? html : JSON.stringify(html) });
      if (md) docs.push({ path: `/${locale}${route}.md`, text: typeof md === "string" ? md : JSON.stringify(md) });
    }
  }
  assert.ok(docs.length >= 60, `only ${docs.length} documents checked`);
  const hits = docs.flatMap((doc) => {
    // The i18n note's data attribute is markup, not text; verbatim quotes are the source's own words.
    const text = decode(doc.text.replace(/data-i18n-disclosure=""/g, "").replace(/<blockquote[\s\S]*?<\/blockquote>|<q\b[\s\S]*?<\/q>/gi, " "));
    const match = text.match(new RegExp(`.{0,80}(?:${CLEAN_2026_12_15.source}).{0,40}`, "i"));
    return match ? [`${doc.path}: ...${match[0]}...`] : [];
  });
  assert.deepEqual(hits, []);
});
test("the auction detail card leaves out the Verified row instead of printing 'Not verified' (2026-12-15)", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "server", "candidate-detail-page.js"), "utf8");
  assert.doesNotMatch(source, /"Not verified"/);
});
