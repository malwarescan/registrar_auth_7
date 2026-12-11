// Rule-based row tags (new-sites/TAGS-SPEC.md rules 1-12) on the backorder
// guide, the expired-domain auctions guide and the backorder-service post.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const { FACTS, SOURCES } = require("../server/blog/store");
const tags = require("../server/tags/backorder-service-tags");
const timeline = require("../server/tags/auction-timeline-tags");
const { SERVICES_COMPARED, SERVICES_TAG_COLUMNS, servicesTags } = require("../server/guides/backorder-platforms");
const { GUIDES } = require("../server/guides/guide-content");
const { renderGuidePage, renderGuideMarkdown } = require("../server/renderers/guides-renderer");
const { renderBlogPostPage, postToMarkdown } = require("../server/renderers/blog-renderer");
const { BLOG_POSTS, renderPost } = require("../server/blog/posts");

const BASE = "https://urlsnatcher.com";
const BACKORDER = "what-is-a-domain-backorder";
const AUCTIONS = "how-do-expired-domain-auctions-work";
const POST = "which-backorder-service-to-use";
const FACT = new Map(FACTS.map((record) => [record.id, record]));

const guideHtml = (slug) => renderGuidePage(slug, BASE);
const postHtml = () => renderBlogPostPage(POST, BASE);
const post = () => renderPost(BLOG_POSTS.find((item) => item.slug === POST));
const termsTable = () => post().blocks.find((block) => block.type === "table" && block.columns[1] === "Charge on a catch, no rivals");

/** The <table> that holds a given header cell, from rendered HTML. */
function tableWith(html, header) {
  const at = html.indexOf(`<th scope="col">${header}</th>`);
  assert.ok(at > 0, header);
  return html.slice(html.lastIndexOf("<table", at), html.indexOf("</table>", at) + 8);
}
const rowsOf = (table) => [...table.matchAll(/<tr( data-tags="([^"]*)")?>([\s\S]*?)<\/tr>/g)].map((match) => ({ tags: (match[2] || "").split(" ").filter(Boolean), html: match[3] }));
const cellsOf = (row) => [...row.html.matchAll(/<td>([\s\S]*?)<\/td>/g)].map((match) => match[1]);
const badgesIn = (html) => [...html.matchAll(/<span class="tag tag-(positive|fact|warning)" data-tag="([a-z0-9-]+)"/g)].map((match) => ({ kind: match[1], slug: match[2] }));

test("rules run on verified facts only: every fact behind a tag is sourced and dated", () => {
  for (const [key, spec] of Object.entries(tags.SERVICE_FACTS)) {
    for (const [field, id] of Object.entries(spec)) {
      if (field === "name") continue;
      const record = FACT.get(id);
      assert.ok(record, `${key}.${field} -> ${id}`);
      assert.ok(SOURCES[record.source], id);
      assert.match(record.checked, /^\d{4}-\d{2}-\d{2}$/, id);
    }
  }
  // Services with no verified facts never carry a tag (rule 4: never tag an absence).
  const result = servicesTags();
  for (const key of ["godaddy", "namecom", "namejet", "snapnames"]) {
    assert.deepEqual(result.rowTags[key], [], key);
    assert.deepEqual(result.cells[key], {}, key);
  }
});

test("each rule fires exactly on the services whose facts meet it (recomputed from facts.json)", () => {
  const result = servicesTags();
  const fired = (slug) => result.tags.find((tag) => tag.slug === slug).services.map((service) => service.key).sort();
  const withFact = (suffix, test = (value) => value === true) =>
    Object.entries(tags.SERVICE_FACTS)
      .filter(([, spec]) => spec[suffix] && FACT.get(spec[suffix]) && FACT.get(spec[suffix]).value !== "Not verified" && test(FACT.get(spec[suffix]).value))
      .map(([key]) => key)
      .sort();
  assert.deepEqual(fired("no-charge-unless-caught"), withFact("chargeOnSuccess"));
  assert.deepEqual(fired("no-charge-unless-caught"), ["catchclub", "dropcatch", "dynadot", "parkio"]);
  assert.deepEqual(fired("registration-included"), withFact("registrationIncluded", Boolean));
  assert.deepEqual(fired("registration-included"), ["dropcatch", "parkio"]);
  assert.deepEqual(fired("prefund-returned"), ["catchclub"]);
  assert.deepEqual(fired("cancel-before-drop"), ["parkio"]);
  assert.deepEqual(fired("backorder-holders-only"), ["catchclub"]);
  assert.deepEqual(fired("bid-deposit"), ["dynadot"]);
  // Shortest auction: the smallest published maximum length among services that publish one.
  const lengths = Object.entries(tags.SERVICE_FACTS)
    .filter(([, spec]) => spec.auctionDays && Array.isArray(FACT.get(spec.auctionDays).value))
    .map(([key, spec]) => [key, FACT.get(spec.auctionDays).value[1]]);
  const min = Math.min(...lengths.map(([, max]) => max));
  assert.deepEqual(fired("shortest-auction"), lengths.filter(([, max]) => max === min).map(([key]) => key).sort());
  // DropCatch's price is not verified, so no lowest-price tag (only Park.io has a flat price).
  assert.deepEqual(fired("lowest-backorder-price"), []);
});

test("superlatives need two comparable values and tag every tie", () => {
  const lowest = tags.TAGS.find((tag) => tag.slug === "lowest-backorder-price");
  const shortest = tags.TAGS.find((tag) => tag.slug === "shortest-auction");
  const price = (value) => ({ price: { value } });
  assert.equal(lowest.applies(price(99), { flatPrices: [99] }), false, "one price is not a superlative");
  assert.equal(lowest.applies(price(59), { flatPrices: [59, 59, 99] }), true);
  assert.equal(lowest.applies(price(99), { flatPrices: [59, 59, 99] }), false);
  const days = (value) => ({ auctionDays: { value } });
  assert.equal(shortest.applies(days([3, 5]), { auctionMax: [5] }), false);
  assert.equal(shortest.applies(days([3, 5]), { auctionMax: [5, 5, 10] }), true, "tie at 5");
  assert.equal(shortest.applies(days([2, 5]), { auctionMax: [5, 5, 10] }), true, "tie at 5");
});

test("a tag on more than 45% of rows is a sentence only; the rest are badged, one per cell", () => {
  for (const [label, result] of [
    ["guide", servicesTags()],
    ["post", tags.computeTags(["catchclub", "dropcatch", "dynadot", "godaddy", "namejet", "parkio", "snapnames"], ["price", "charge", "extensions", "auction", "custody", "refund"])],
  ]) {
    for (const tag of result.tags) {
      if (tag.count === 0) assert.equal(tag.mode, "none", `${label} ${tag.slug}`);
      else assert.equal(tag.mode, tag.count / tag.total > 0.45 ? "sentence" : "badge", `${label} ${tag.slug}`);
    }
    const badged = new Set(Object.values(result.cells).flatMap((cells) => Object.values(cells)));
    for (const tag of result.tags.filter((item) => item.mode === "sentence")) assert.ok(!badged.has(tag.slug), `${label}: ${tag.slug} is not badged`);
  }
  assert.equal(servicesTags().tags.find((tag) => tag.slug === "no-charge-unless-caught").mode, "sentence");
});

test("backorder guide: badges sit in the measured cell, match data-tags, and each tag has a sentence with names, numbers and a date", () => {
  const html = guideHtml(BACKORDER);
  const table = tableWith(html, "Price if the catch succeeds");
  const rows = rowsOf(table).slice(1);
  assert.equal(rows.length, SERVICES_COMPARED.length);
  const result = servicesTags();
  rows.forEach((row, index) => {
    const key = SERVICES_COMPARED[index].tagKey;
    assert.deepEqual(row.tags, result.rowTags[key], key);
    const cells = cellsOf(row);
    cells.forEach((cell, column) => {
      const badges = badgesIn(cell);
      assert.ok(badges.length <= 1, `${key} column ${column}: at most one tag per cell`);
      for (const badge of badges) {
        assert.ok(row.tags.includes(badge.slug), `${key}: ${badge.slug} in data-tags`);
        // Column 1 price, 2 charge, 3 auction.
        assert.equal(SERVICES_TAG_COLUMNS[column - 1], result.tags.find((tag) => tag.slug === badge.slug).column, `${key}: ${badge.slug} column`);
      }
    });
  });
  // No "Not verified" text and no lack disclaimers in the tagged table (blank cells instead).
  const text = table.replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(text, /Not verified|doesn['’]t offer|does not offer|lacks|not available|loses/i);
  // Summary sentences: one per firing tag, naming every service it fires on, the number and the check date.
  const guide = GUIDES.find((item) => item.slug === BACKORDER);
  const section = guide.sections.find((item) => item.id === "services-compared");
  const fired = result.tags.filter((tag) => tag.mode !== "none");
  assert.equal(section.tagSummary.length, fired.length);
  fired.forEach((tag, index) => {
    const sentence = section.tagSummary[index];
    assert.ok(sentence.toLowerCase().startsWith(tag.label), sentence);
    for (const service of tag.services) assert.ok(sentence.includes(service.name), `${tag.slug}: ${service.name}`);
    assert.match(sentence, /checked \d{1,2} [A-Z][a-z]+ 2026\.$/, sentence);
    assert.ok(html.includes(`<li>${sentence.replace(/&/g, "&amp;").replace(/'/g, "&#39;")}</li>`), sentence);
  });
  const summary = section.tagSummary.join(" ");
  assert.match(summary, /Park\.io \(\$99 with registration\)/);
  assert.match(summary, /Dynadot \(10% of any bid over \$2,000\)/);
  assert.match(summary, /DropCatch \(3-5 days; catch\.club 3-7 days, Dynadot 7-10 days\)/);
  assert.doesNotMatch(summary, /\$59/);
  // "How tags are assigned": one written rule per tag the table uses.
  const method = guide.sections.find((item) => item.id === "how-tags-are-assigned");
  assert.equal(method.list.length, result.tags.length);
  result.tags.forEach((tag, index) => assert.ok(method.list[index].toLowerCase().startsWith(tag.label), tag.slug));
  assert.ok(html.includes('id="how-tags-are-assigned"'));
  // Markdown copy carries the same badges and sentences.
  const md = renderGuideMarkdown(BACKORDER, BASE);
  assert.match(md, /Varies by extension \(tag: registration included\)/);
  assert.match(md, /\(warning: bid deposit\)/);
  for (const sentence of section.tagSummary) assert.ok(md.includes(`- ${sentence}`), sentence);
  // The answer-first lead keeps its definition.
  assert.match(guide.answer[0], /^A domain backorder is /);
});

test("warning tags are styled differently from positive and fact tags", () => {
  const html = guideHtml(BACKORDER);
  const style = (cls) => (html.match(new RegExp(`\\.${cls} \\{([^}]*)\\}`)) || [])[1];
  assert.ok(style("tag-warning") && style("tag-positive") && style("tag-fact"));
  assert.notEqual(style("tag-warning"), style("tag-positive"));
  assert.match(style("tag-warning"), /dashed/);
  assert.doesNotMatch(style("tag-positive"), /dashed/);
  for (const badge of badgesIn(html)) assert.equal(badge.kind, tags.tagDef(badge.slug).kind, badge.slug);
  assert.ok(badgesIn(html).some((badge) => badge.kind === "warning"));
});

test("backorder post: terms table tags, data-tags, sentences with numbers and the written rules", () => {
  const block = termsTable();
  assert.ok(block.rowTags && block.rowTags.length === block.rows.length);
  for (const row of block.rows) for (const cell of row) assert.ok((cell.match(/\{\{tag:/g) || []).length <= 1, cell);
  for (const row of block.rows) for (const cell of row) assert.doesNotMatch(cell, /Not verified/, row[0]);
  const html = postHtml();
  const table = tableWith(html, "Charge on a catch, no rivals");
  const rows = rowsOf(table).slice(1);
  rows.forEach((row, index) => {
    assert.deepEqual(row.tags, block.rowTags[index]);
    for (const badge of badgesIn(row.html)) assert.ok(row.tags.includes(badge.slug), badge.slug);
  });
  const badged = badgesIn(table).map((badge) => badge.slug);
  for (const slug of ["registration-included", "prefund-returned", "cancel-before-drop", "backorder-holders-only", "shortest-auction", "bid-deposit", "refund-fee", "custody-period", "lists-com"]) assert.ok(badged.includes(slug), slug);
  assert.ok(!badged.includes("no-charge-unless-caught") && !badged.includes("auction-if-contested"), "over-45% tags are sentences only");
  const blocks = post().blocks;
  const at = blocks.indexOf(blocks.find((item) => item === blocks.find((b) => b.type === "table" && b.columns[1] === "Charge on a catch, no rivals")));
  const summary = blocks[at + 2];
  assert.equal(summary.type, "list");
  const text = summary.items.join(" ");
  assert.match(text, /Refund fee: Park\.io \(10% on account-credit refunds\); checked 2026-12-03\./);
  assert.match(text, /Custody period: catch\.club \(60 days before delivery\); checked 2026-12-03\./);
  assert.match(text, /No charge unless caught: catch\.club, DropCatch, Dynadot and Park\.io; checked 2026-12-03\./);
  assert.ok(blocks.some((item) => item.type === "h3" && item.id === "how-tags-are-assigned"));
  const md = postToMarkdown(post(), BASE);
  assert.match(md, /\(warning: refund fee\)/);
  assert.doesNotMatch(md, /\{\{tag:/);
});

test("auctions guide: two registrars, so tags are sentences with day numbers and dates, never badges", () => {
  const result = timeline.computeTimelineTags();
  for (const tag of result) assert.equal(tag.mode, "sentence", tag.slug);
  const html = guideHtml(AUCTIONS);
  assert.equal(badgesIn(html).length, 0);
  const sentences = timeline.summarySentences();
  assert.deepEqual(sentences, [
    "Earliest auction listing: NameSilo (day 5 after expiration; GoDaddy day 26); checked 30 November 2026 (NameSilo) and 9 November 2026 (GoDaddy).",
    "Latest final auction day: GoDaddy (day 43 after expiration; NameSilo day 41); checked 30 November 2026 (NameSilo) and 9 November 2026 (GoDaddy).",
  ]);
  for (const sentence of sentences) assert.ok(html.includes(sentence), sentence);
  // The day counts in the sentences are the ones in the visible timeline table.
  const table = tableWith(html, "NameSilo");
  assert.match(table, /From 5 days after expiration/);
  assert.match(table, /26 days after expiration/);
  assert.match(table, /Day 41 of expiration/);
  assert.match(table, /day 43/);
  assert.ok(html.includes('id="how-tags-are-assigned"'));
});

// Layout: no table is wider than its container at 1024 and 1440 px. Needs
// Chrome (CHROME_PATH or the default macOS path); skipped where it is absent.
const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
test("tagged tables fit their container at 1024 and 1440 px", { skip: !fs.existsSync(CHROME) && "Chrome not installed", timeout: 180000 }, async () => {
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    const pages = [
      ["guide backorder", guideHtml(BACKORDER)],
      ["guide auctions", guideHtml(AUCTIONS)],
      ["post backorder services", postHtml()],
    ];
    for (const width of [1024, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      for (const [label, html] of pages) {
        await page.setContent(html, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(() =>
          [...document.querySelectorAll("table")].map((table) => {
            const box = table.parentElement;
            return { caption: (table.querySelector("caption, th") || {}).textContent, table: table.scrollWidth, box: box.clientWidth, boxScroll: box.scrollWidth };
          })
        );
        for (const item of overflow) {
          assert.ok(item.table <= item.box + 1, `${label} @${width}: table "${item.caption}" ${item.table}px > container ${item.box}px`);
          assert.ok(item.boxScroll <= item.box + 1, `${label} @${width}: "${item.caption}" scrolls horizontally`);
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
