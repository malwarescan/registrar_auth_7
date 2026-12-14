// /blog gates (BLOG-HARNESS.md Layer 0 and Layer 4, plus the owner's decision-post structure).
// Gate 6, the skeptical critic pass, is recorded on each post and enforced for approved posts.
const test = require("node:test");
const assert = require("node:assert/strict");
const { SOURCES, FACTS, RDAP_SAMPLE, allowedNumbers, rdapSummary, auctionSnapshotSummary, dnsCheckSummary, isOwnerUrl, isOwnerHomepage } = require("../server/blog/store");
const { BLOG_POSTS, listPosts, renderPost } = require("../server/blog/posts");
const {
  parseInline,
  plainText,
  postToMarkdown,
  postSchemaNodes,
  renderBlogPostPage,
  renderBlogIndexPage,
  resolveBlogRoute,
} = require("../server/renderers/blog-renderer");
const { listBlogSitemapEntries, getCoreSitemapPaths } = require("../server/sitemap");

const BASE = "https://urlsnatcher.com";
const posts = () => BLOG_POSTS.map(renderPost);
const words = (value) => String(value).split(/\s+/).filter(Boolean);

function blockText(block) {
  switch (block.type) {
    case "p":
    case "h2":
    case "h3":
      return [plainText(block.text)];
    case "list":
      return block.items.map(plainText);
    case "table":
      return [plainText(block.caption), ...block.columns, ...block.rows.flat().map(plainText)];
    case "faq":
      return block.items.flatMap((item) => [item.question, plainText(item.answer)]);
    case "code":
      return [block.caption];
    default:
      return [];
  }
}

/** Everything a reader reads, except the disclosure (checked separately) and code bodies. */
const prose = (post) => [post.title, post.description, ...post.lead.map(plainText), ...post.blocks.flatMap(blockText)].join("\n");
const headings = (post) => post.blocks.filter((block) => block.type === "h2" || block.type === "h3");

function sentences(text) {
  return plainText(text)
    .replace(/\b(e\.g|i\.e|vs)\./gi, "X")
    .replace(/\.(com|net|org|io|co|ai|uk|de|eu|ca|cx|am|me|tv|club|txt|md|json)\b/gi, "X")
    .replace(/\d\.\d/g, "0")
    .split(/[.!?](?:\s|$)/)
    .filter((part) => part.trim().length > 1);
}

test("Layer 0: every post declares an archetype and a full evidence pack", () => {
  assert.equal(BLOG_POSTS.length, 8);
  assert.equal(new Set(BLOG_POSTS.map((post) => post.slug)).size, 8);
  for (const post of BLOG_POSTS) {
    assert.ok(post.archetype && post.primaryChannel, post.slug);
    assert.ok(post.evidence.trigger.length > 40, post.slug);
    assert.ok(post.evidence.rejectedAlternatives.length >= 2, post.slug);
    assert.ok(post.evidence.artifacts.length >= 1, post.slug);
    for (const number of post.evidence.numbers) {
      assert.ok(number.source.length > 10, number.label);
      assert.match(number.date, /^\d{4}-\d{2}-\d{2}$/, number.label);
    }
  }
});

test("data: every fact cites a dated source and every post cites only known sources", () => {
  for (const [key, source] of Object.entries(SOURCES)) {
    assert.match(source.checked, /^\d{4}-\d{2}-\d{2}$/, key);
    assert.ok(source.url && source.label, key);
  }
  for (const record of FACTS) {
    assert.ok(SOURCES[record.source], `${record.id} -> ${record.source}`);
    assert.match(record.checked, /^\d{4}-\d{2}-\d{2}$/, record.id);
    assert.ok(record.value !== undefined && record.value !== "", record.id);
  }
  for (const post of posts()) {
    assert.ok(post.sources.length >= 5, post.slug);
    // Every source keeps its URL on record; only NameSilo, saw.com and catch.club pages on posts
    // not flagged linkOwner are listed as plain text.
    for (const source of post.sources) {
      assert.ok(source.url, `${post.slug}: ${source.key}`);
      assert.equal(source.linked, post.linkOwner || !isOwnerUrl(source.url), `${post.slug}: ${source.key} linked`);
    }
    assert.ok(post.sources.filter((source) => source.linked).length >= 5, `${post.slug}: at least 5 linked sources`);
  }
  // Sources added for inline use carry the exact quote they support.
  for (const [key, source] of Object.entries(SOURCES)) if (source.checked >= "2026-12-05") assert.ok(source.quote && source.quote.length > 20, `${key}: quote`);
});

test("decision structure: lead rule, situation table, inputs, walkthrough, cost by day, what would change it, FAQ", () => {
  const ORDER = ["answer-by-situation", "what-you-need-to-decide", "walkthrough", "cost-by-day", "what-would-change-this-answer", "faq"];
  // The cost section is per day for expiry posts, per number of services for the backorder-service post,
  // the computed auction-snapshot figures for the expired-domain buying post, and the per-extension
  // recovery deadline and release day for the redemption-by-extension post, and the days of warning
  // each source gives for the finding-expiring-domains post, and the measured catch rate by name type
  // with the cost of each path for the dropping-domain catch-rate post.
  const COST_IDS = ["cost-by-day", "cost-at-several-services", "what-the-auction-data-shows", "last-day-by-extension", "warning-days-by-source", "catch-rate-by-name-type"];
  for (const post of posts()) {
    // Lead: 2-3 sentences, stating the rule with its numbers.
    assert.equal(post.lead.length, 1, post.slug);
    const leadSentences = sentences(post.lead[0]).length;
    assert.ok(leadSentences >= 2 && leadSentences <= 3, `${post.slug}: lead has ${leadSentences} sentences`);
    assert.match(post.lead[0], /\d/, post.slug);
    const h2s = post.blocks.filter((block) => block.type === "h2").map((block) => block.id);
    const costId = h2s.find((id) => COST_IDS.includes(id));
    assert.ok(costId, `${post.slug}: cost section`);
    assert.deepEqual(h2s, ORDER.map((id) => (id === "cost-by-day" ? costId : id)), post.slug);

    const section = (id) => {
      const at = post.blocks.findIndex((block) => block.type === "h2" && block.id === id);
      const next = post.blocks.findIndex((block, index) => index > at && block.type === "h2");
      return post.blocks.slice(at + 1, next === -1 ? undefined : next);
    };

    const situation = section("answer-by-situation").find((block) => block.type === "table");
    assert.ok(situation, `${post.slug}: situation table`);
    assert.deepEqual(situation.columns, ["Your situation", "What to do", "Why (sourced)", "Check first"]);
    assert.ok(situation.rows.length >= 5, post.slug);
    // Every conditional names the extension, the phase and the number.
    for (const row of situation.rows) {
      const cell = plainText(row[0]);
      assert.match(cell, /(^|\s)\.(com|net|org|io|co|ai|uk|de|eu|ca)\b/, `${post.slug}: extension in "${cell}"`);
      assert.match(cell, /\d/, `${post.slug}: number in "${cell}"`);
      assert.match(cell, /expir|grace|redemption|pending|delete|day|auto renew|client hold|status/i, `${post.slug}: phase in "${cell}"`);
      for (const value of row) assert.ok(plainText(value).trim().length > 3, `${post.slug}: empty cell`);
    }

    assert.ok(section("what-you-need-to-decide").some((block) => block.type === "list" && block.items.length >= 3), post.slug);
    const walkthrough = section("walkthrough").find((block) => block.type === "list" && block.ordered);
    assert.ok(walkthrough && walkthrough.items.length >= 4, `${post.slug}: ordered walkthrough`);
    // A count in the title ("the 6 settings") must match the walkthrough.
    const titleCount = post.title.match(/\bthe (\d+) /);
    if (titleCount) assert.equal(walkthrough.items.length, Number(titleCount[1]), `${post.slug}: title count`);
    for (const item of walkthrough.items) assert.match(plainText(item), /\bday|\d/i, `${post.slug}: step without a deadline: ${item.slice(0, 50)}`);
    const cost = section(costId);
    assert.ok(cost.some((block) => block.type === "table"), `${post.slug}: cost-by-day table`);
    assert.match(cost.flatMap(blockText).join(" "), /\$\d/, `${post.slug}: cost-by-day shows prices`);
    assert.ok(section("what-would-change-this-answer").some((block) => block.type === "list" && block.items.length >= 3), post.slug);
    const faq = section("faq").find((block) => block.type === "faq");
    assert.ok(faq && faq.items.length >= 3 && faq.items.length <= 5, post.slug);
  }
});

test("gate 3: banned lexicon, rankings, hub-meta, emojis and Title Case headings", () => {
  const banned =
    /seamless|robust|cutting-edge|game-changer|best-in-class|unparalleled|holistic|synergy|supercharge|empower|unlock the power|leverage|utilize|thrilled to announce|excited to share|in today's fast-paced|let's dive in|delve|industry-leading|\bbest\b|#1\b|top pick|editor['’]s choice|\bwinner\b|★|\b\d(\.\d)?\s?\/\s?5\b|star rating|\brating/i;
  const hubMeta = /namemog|tldeezy|urlsnatcher|url snatcher|snatch\.auction|brandoph|namesnatcher|chatgpt|perplexity|\bLLMs?\b|\bAI\b|citation|retriev|indexnow|\bGEO\b|\bAEO\b|answer engine|monitor/;
  const hubMetaInsensitive = new RegExp(hubMeta.source.replace("|\\bAI\\b", ""), "i");
  const emoji = /\p{Extended_Pictographic}/u;
  const PROPER = /^(RDAP|ICANN|IANA|ERRP|EPP|DNS|NameSilo|Cloudflare|Dynadot|Namecheap|Porkbun|DropCatch|Park\.io|Verisign|Account|Funds|Not|PayPal|CO|Registry|Google)$/;
  for (const post of posts()) {
    const text = prose(post);
    assert.doesNotMatch(text, banned, post.slug);
    assert.doesNotMatch(text, hubMeta, post.slug);
    assert.doesNotMatch(text, hubMetaInsensitive, post.slug);
    assert.doesNotMatch(text, emoji, post.slug);
    assert.doesNotMatch(text, /,\s*(ensuring|enabling|allowing|empowering|streamlining|fostering)\b/i, post.slug);
    assert.doesNotMatch(text, /\bnot just\b[^.]{0,60}[,—-]\s*(it's|it is)\b/i, post.slug);
    // No sales voice for the operator.
    assert.doesNotMatch(text, /\b(we offer|our service|sign up|try namesilo|at namesilo we)\b/i, post.slug);
    for (const heading of [post.title, ...headings(post).map((item) => item.text)]) {
      const list = words(heading);
      const capitalised = list.slice(1).filter((word, index) => /^[A-Z][a-z]/.test(word) && !/[?.!]$/.test(list[index]) && !PROPER.test(word.replace(/[^\w.]/g, "")));
      assert.deepEqual(capitalised, [], `Title Case: ${heading}`);
    }
  }
});

test("gate 5: every price, count and date in a post traces to data/blog or the evidence pack", () => {
  const allowed = allowedNumbers();
  const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";
  const iso = (month, day, year) => new Date(`${month} ${day}, ${year} UTC`).toISOString().slice(0, 10);
  const dates = new Set([...allowed].filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)));
  for (const source of Object.values(SOURCES)) [source.checked, source.pageDate].filter(Boolean).forEach((value) => dates.add(value));
  for (const record of FACTS) if (typeof record.value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(record.value)) dates.add(record.value);
  const summary = rdapSummary();
  for (const key of ["queriedDate", "auctionEndFirst", "auctionEndLast", "expiryFirst", "expiryLast", "lastChangedFirst", "lastChangedLast"]) dates.add(summary[key]);
  const auctions = auctionSnapshotSummary();
  for (const key of ["fetchedDate", "endFirst", "endLast"]) dates.add(auctions[key]);
  const check = dnsCheckSummary();
  dates.add(check.queriedDate);
  for (const row of check.rows.filter((item) => item.inRedemption)) [row.pendingDeleteFrom, row.releaseOn].forEach((value) => dates.add(value));

  for (const post of posts()) {
    const postDates = new Set([...dates, post.datePublished, ...post.evidence.numbers.map((item) => item.date)]);
    const evidenceValues = new Set(post.evidence.numbers.flatMap((item) => [...item.value.matchAll(/\d+(?:\.\d+)?/g)].map((match) => match[0])));
    // The registrar brand 101domain is a name, not a figure.
    let text = prose(post).replace(/\b101domain\b/g, "");
    text = text.replace(new RegExp(`\\b(${MONTHS}) (\\d{1,2})-(\\d{1,2}), (\\d{4})\\b`, "g"), (all, month, from, to, year) => {
      for (const day of [from, to]) assert.ok(postDates.has(iso(month, day, year)), `${post.slug}: ${all}`);
      return "";
    });
    text = text.replace(new RegExp(`\\b(${MONTHS}) (\\d{1,2}), (\\d{4})\\b`, "g"), (all, month, day, year) => {
      assert.ok(postDates.has(iso(month, day, year)), `${post.slug}: ${all}`);
      return "";
    });
    text = text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (value) => {
      assert.ok(postDates.has(value), `${post.slug}: ${value}`);
      return "";
    });
    for (const match of text.matchAll(/\$?(\d[\d,]*(?:\.\d+)?)/g)) {
      const value = match[1].replace(/,/g, "");
      const context = text.slice(Math.max(0, match.index - 40), match.index + 20);
      assert.ok(allowed.has(value) || evidenceValues.has(value), `${post.slug}: ${match[0]} in "${context}"`);
    }
  }
});

test("gate 5: unverified values are never printed as numbers", () => {
  for (const post of posts()) {
    const text = prose(post);
    assert.doesNotMatch(text, /\$59\b/, `${post.slug}: DropCatch $59 is not verified`);
    // A DropCatch dollar figure may only be an auction increment or a computed bid, never its backorder price.
    assert.doesNotMatch(text, /DropCatch[^.\n]{0,80}(backorder price|price is|charges?|costs?|fee)[^.\n]{0,30}\$\d/i, `${post.slug}: DropCatch price`);
    // In any table column about the charge on a catch or the price, DropCatch's cell carries no dollar figure (its verified placement fee of zero is exempt).
    for (const block of post.blocks.filter((item) => item.type === "table")) {
      const priceColumns = block.columns.map((column, index) => (/charge|price/i.test(column) && !/at placement/i.test(column) ? index : -1)).filter((index) => index >= 0);
      for (const row of block.rows.filter((cells) => /^DropCatch\b/.test(cells[0])))
        for (const index of priceColumns) assert.doesNotMatch(row[index], /\$\d/, `${post.slug}: DropCatch price cell in "${block.caption}"`);
    }
    assert.doesNotMatch(text, /NameSilo[^.]{0,60}restore[^.]{0,40}\$\d/i, `${post.slug}: NameSilo restore fee`);
    assert.doesNotMatch(text, /\.ai[^.]{0,40}restore[^.]{0,30}\$\d/, `${post.slug}: .ai restore price`);
  }
});

test("house mechanics: paragraphs of 1-4 sentences, FAQ answers of 25-65 words", () => {
  for (const post of posts())
    for (const block of post.blocks) {
      if (block.type === "p") assert.ok(sentences(block.text).length <= 4, `${post.slug}: ${block.text.slice(0, 60)}`);
      if (block.type === "faq")
        for (const item of block.items) {
          const count = words(plainText(item.answer)).length;
          assert.ok(count >= 25 && count <= 65, `${post.slug}: FAQ "${item.question}" has ${count} words`);
          assert.match(item.question, /\?$/, item.question);
        }
      if (block.type === "table") {
        assert.ok(block.caption.length > 10, post.slug);
        for (const row of block.rows) assert.equal(row.length, block.columns.length, `${post.slug}: ${block.caption}`);
      }
    }
});

test("artifact integrity: the RDAP excerpt matches the stored lookup exactly", () => {
  for (const post of posts())
    for (const block of post.blocks.filter((item) => item.type === "code")) {
      assert.equal(block.language, "json");
      const shown = JSON.parse(block.code);
      const domain = block.caption.match(/for ([a-z0-9-]+\.com)/)[1];
      const row = RDAP_SAMPLE.rows.find((item) => item.domain === domain);
      assert.ok(row, domain);
      assert.deepEqual(shown.status, row.rdapStatus);
      const events = Object.fromEntries(shown.events.map((event) => [event.eventAction, event.eventDate]));
      assert.equal(events.registration, row.registration);
      assert.equal(events.expiration, row.expiration);
      assert.equal(events["last changed"], row.lastChanged);
    }
});

test("RDAP sample: aggregates are recomputed from the stored rows", () => {
  const summary = rdapSummary();
  assert.equal(summary.total, RDAP_SAMPLE.rows.length);
  assert.equal(summary.redemption + summary.pendingDelete + summary.renewed, summary.total);
  assert.deepEqual(summary.registrars, ["NameSilo, LLC"]);
  assert.ok(summary.gapMin <= summary.gapMax);
});

test("auction snapshot: aggregates are recomputed from the stored rows", () => {
  const snapshot = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "data", "namesilo-auctions-snapshot.json"), "utf8"));
  const summary = auctionSnapshotSummary();
  const bidIndex = snapshot.fields.indexOf("bidsQuantity");
  assert.equal(summary.total, snapshot.rows.length);
  assert.equal(summary.total, snapshot.count);
  assert.equal(summary.fetched - summary.excluded, summary.total);
  assert.equal(summary.withBid, snapshot.rows.filter((row) => row[bidIndex] > 0).length);
  assert.equal(summary.withBid + summary.noBid, summary.total);
  const { latest, middle, old } = summary.years;
  assert.equal(latest.count + middle.count + old.count, summary.total);
  assert.equal(latest.withBid + middle.withBid + old.withBid, summary.withBid);
  assert.equal(summary.tlds.reduce((sum, entry) => sum + entry.count, 0), summary.total);
  assert.equal(summary.commonOpeningCount + summary.otherOpenings, summary.total);
  assert.equal(summary.fetchedDate, SOURCES.auctionSnapshot.checked);
});

test("HTML: H1 then the direct answer before any chrome; Sources last, no disclosure line; Article, FAQPage and breadcrumb JSON-LD", () => {
  for (const post of posts()) {
    const html = renderBlogPostPage(post.slug, BASE, { includeDrafts: true });
    const article = html.slice(html.indexOf("<article>"), html.indexOf("</article>"));
    assert.match(article, /^<article>\s*<h1>[^<]+<\/h1>\s*<p class="blog-answer">/, `${post.slug}: answer right under H1`);
    const sourcesAt = article.indexOf('<h2 id="sources">');
    assert.ok(sourcesAt > 0, `${post.slug}: sources`);
    assert.match(article.slice(sourcesAt), /^<h2 id="sources">Sources<\/h2>\s*<ul>[\s\S]*<\/ul>\s*<\/section>\s*$/, `${post.slug}: sources are last`);
    assert.doesNotMatch(html, /blog-disclosure|Disclosure:/, `${post.slug}: no disclosure line (owner rule 2026-12-15)`);
    assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="/blog/${post.slug}.md" />`), post.slug);
    assert.ok(html.includes(`<link rel="canonical" href="${BASE}/blog/${post.slug}" />`), post.slug);
    if (post.status === "draft") assert.match(html, /<meta name="robots" content="noindex,follow" \/>/, `${post.slug}: drafts are noindex`);
    else assert.doesNotMatch(html, /noindex/, `${post.slug}: approved posts are indexable`);
    for (const source of post.sources) {
      const href = `href="${source.url.replace(/&/g, "&amp;")}"`;
      if (source.linked) assert.ok(html.includes(href), `${post.slug}: ${source.key}`);
      else assert.ok(!html.includes(href) && html.includes(source.label.replace(/&/g, "&amp;").replace(/'/g, "&#39;").replace(/"/g, "&quot;")), `${post.slug}: ${source.key} named, not linked`);
    }
    const graphs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const types = graphs.flatMap((match) => JSON.parse(match[1])["@graph"].map((node) => node["@type"]));
    for (const type of ["Article", "FAQPage", "BreadcrumbList", "Organization"]) assert.ok(types.includes(type), `${post.slug}: ${type}`);
    // The article graph ends inside the first 32KB of the page.
    assert.ok(Buffer.byteLength(html.slice(0, graphs[0].index + graphs[0][0].length)) < 32768, `${post.slug}: JSON-LD within 32KB`);
    // citation lists exactly the external URLs the page body links; mentions names the organizations in the text.
    const articleNode = JSON.parse(graphs[0][1])["@graph"].find((node) => node["@type"] === "Article");
    const bodyHrefs = new Set([...article.matchAll(/<a href="(https?:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&")));
    assert.deepEqual(new Set(articleNode.citation.map((item) => item.url)), bodyHrefs, `${post.slug}: citation`);
    assert.ok(articleNode.citation.every((item) => item["@type"] === "CreativeWork" && item.name), `${post.slug}: citation nodes`);
    assert.ok(articleNode.mentions.length >= 3, `${post.slug}: mentions`);
    assert.ok(articleNode.mentions.some((item) => item["@id"] === "https://www.namesilo.com/#organization") === /NameSilo/.test(prose(post)), `${post.slug}: NameSilo mention`);
    for (const item of articleNode.mentions.filter((node) => !node["@id"])) assert.ok(item["@type"] === "Organization" && /^https:\/\//.test(item.url), `${post.slug}: ${item.name}`);
    const faq = postSchemaNodes(post, BASE).find((node) => node["@type"] === "FAQPage");
    assert.equal(faq.mainEntity.length, post.blocks.find((block) => block.type === "faq").items.length);
  }
});

test("Markdown copy carries the lead, every section and the sources last, with no disclosure line", () => {
  for (const post of posts()) {
    const md = postToMarkdown(post, BASE);
    assert.ok(md.startsWith(`# ${post.title}\n\n${post.lead[0]}`), post.slug);
    for (const heading of headings(post)) assert.ok(md.includes(`## ${heading.text}`), `${post.slug}: ${heading.text}`);
    for (const source of post.sources) {
      const url = source.url.startsWith("/") ? `${BASE}${source.url}` : source.url;
      if (source.linked) assert.ok(md.includes(`](${url})`), `${post.slug}: ${source.key}`);
      else assert.ok(!md.includes(`](${url})`) && md.includes(`- ${source.label}, checked ${source.checked}`), `${post.slug}: ${source.key} named, not linked`);
    }
    const sourcesBlock = md.slice(md.indexOf("## Sources"));
    assert.ok(md.indexOf("## Sources") > 0 && /^## Sources\n\n(- [^\n]+\n?)+$/.test(sourcesBlock.trimEnd() + "\n"), `${post.slug}: sources last`);
    assert.doesNotMatch(md, /Disclosure:/, post.slug);
  }
});

test("publishing gate: drafts stay out of production, sitemap and the public index", () => {
  for (const post of BLOG_POSTS.filter((item) => item.status === "approved")) {
    assert.ok(post.approval?.by && post.approval?.date, `${post.slug}: approval`);
    assert.match(post.critic?.result || "", /clean/i, `${post.slug}: critic`);
  }
  const drafts = BLOG_POSTS.filter((post) => post.status !== "approved");
  for (const post of drafts) {
    assert.equal(resolveBlogRoute(`/blog/${post.slug}`, { includeDrafts: false }), null, post.slug);
    assert.deepEqual(resolveBlogRoute(`/blog/${post.slug}`, { includeDrafts: true }), { type: "post", slug: post.slug });
    assert.deepEqual(resolveBlogRoute(`/blog/${post.slug}.md`, { includeDrafts: true }), { type: "markdown", slug: post.slug });
    assert.ok(!getCoreSitemapPaths().includes(`/blog/${post.slug}`), post.slug);
  }
  assert.equal(listPosts(false).length, BLOG_POSTS.length - drafts.length);
  assert.deepEqual(resolveBlogRoute("/blog"), { type: "index" });
  assert.equal(resolveBlogRoute("/blog/not-a-post", { includeDrafts: true }), null);
  assert.deepEqual(resolveBlogRoute("/blog/data/rdap-sample-2026-12-03.json"), { type: "data", file: "rdap-sample-2026-12-03.json" });
  assert.equal(resolveBlogRoute("/blog/data/facts.json"), null);
  assert.equal(resolveBlogRoute("/blog/data/../sources.json"), null);
  assert.equal(resolveBlogRoute("/blog/../index.html", { includeDrafts: true }), null);

  // Once approved, a post and /blog enter the core sitemap with the post's dateModified.
  const entries = listBlogSitemapEntries(BLOG_POSTS.slice(0, 1));
  assert.equal(entries[0].pathname, "/blog");
  assert.equal(entries[1].pathname, `/blog/${BLOG_POSTS[0].slug}`);
  assert.equal(entries[1].lastmod, renderPost(BLOG_POSTS[0]).dateModified);

  const emptyIndex = renderBlogIndexPage(BASE, { includeDrafts: false });
  if (!listPosts(false).length) assert.match(emptyIndex, /noindex,follow/);
  const previewIndex = renderBlogIndexPage(BASE, { includeDrafts: true });
  for (const post of BLOG_POSTS) assert.ok(previewIndex.includes(`/blog/${post.slug}`), post.slug);
  assert.match(previewIndex, /<h1>[^<]+<\/h1>\s*<p class="blog-answer">/);
});

// Inline sources (BRIEF-inline-citations 2026-12-05): the source sits in the sentence, cell or caption
// that states the fact, so each H2 section carries its own.
const sectionsOf = (post) => {
  const out = [];
  for (const block of post.blocks) {
    if (block.type === "h2") out.push({ id: block.id, blocks: [] });
    else if (out.length) out.at(-1).blocks.push(block);
  }
  return out;
};
const rawTexts = (block) =>
  block.type === "p" ? [block.text] : block.type === "list" ? block.items : block.type === "table" ? [block.caption, ...block.rows.flat()] : block.type === "faq" ? block.items.map((item) => item.answer) : [];
const inlineLinks = (texts) => texts.flatMap((text) => parseInline(text).filter((part) => part.kind === "link"));
const NEUTRAL_AUTHORITY = /(^|\.)(icann\.org|iana\.org|rfc-editor\.org|verisign\.com|registry\.co|nic\.io|nic\.ai|nominet\.uk|denic\.de|eurid\.eu|cira\.ca|developers\.google\.com)$/;
const host = (url) => new URL(url).hostname;

test("inline sources: every H2 section that states a number links a listed source inside it", () => {
  for (const post of posts()) {
    const listed = new Set(post.sources.filter((source) => source.linked).map((source) => source.url));
    for (const section of sectionsOf(post)) {
      const texts = section.blocks.flatMap(rawTexts);
      if (!/\d/.test(texts.map(plainText).join(" "))) continue;
      const sourced = inlineLinks(texts).filter((link) => listed.has(link.href));
      assert.ok(sourced.length >= 1, `${post.slug}: section #${section.id} states a number without an inline source`);
    }
    // Every external inline link is one of the post's listed sources, and inline dates are the stored checked dates.
    for (const link of inlineLinks([...post.lead, ...post.blocks.flatMap(rawTexts)]).filter((item) => /^https?:/.test(item.href)))
      assert.ok(listed.has(link.href), `${post.slug}: inline link ${link.href} is not in its sources`);
    for (const text of [...post.lead, ...post.blocks.flatMap(rawTexts)])
      for (const match of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\), checked (\d{4}-\d{2}-\d{2})\)/g)) {
        const source = post.sources.find((item) => item.url === match[2]);
        assert.ok(source && source.checked === match[3], `${post.slug}: ${match[1]} checked ${match[3]}`);
      }
  }
});

test("owner links: deep pages only, on 25-35% of approved posts, each with 2+ neutral authorities", () => {
  const approved = posts().filter((post) => post.status === "approved");
  const linking = approved.filter((post) => post.linkOwner);
  const share = linking.length / approved.length;
  assert.ok(share >= 0.25 && share <= 0.35, `owner-link share ${linking.length}/${approved.length}`);
  for (const post of posts()) {
    const html = renderBlogPostPage(post.slug, BASE, { includeDrafts: true });
    const hrefs = [...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    for (const href of hrefs) assert.ok(!isOwnerHomepage(href), `${post.slug}: owner homepage link ${href}`);
    const ownerLinks = hrefs.filter(isOwnerUrl);
    if (post.linkOwner) {
      assert.ok(ownerLinks.length >= 1, `${post.slug}: flagged linkOwner but links no owner page`);
      const neutral = new Set(post.sources.filter((source) => source.linked && /^https?:/.test(source.url) && NEUTRAL_AUTHORITY.test(host(source.url))).map((source) => source.url));
      assert.ok(neutral.size >= 2, `${post.slug}: ${neutral.size} neutral authorities`);
    } else assert.deepEqual(ownerLinks, [], `${post.slug}: owner links on a post not flagged linkOwner`);
    // Owner pages are still named: plain text in the body and in Sources.
    if (!post.linkOwner) for (const source of post.sources.filter((item) => !item.linked)) assert.ok(isOwnerUrl(source.url), source.key);
  }
});

test("site chrome: the footer names the operator without linking its homepage or any other hub", () => {
  const html = renderBlogPostPage(BLOG_POSTS[0].slug, BASE, { includeDrafts: true });
  const footer = html.slice(html.indexOf('<footer class="site-footer">'));
  assert.match(footer, /URL Snatcher is run by NameSilo\. <a href="\/about\/">About this site<\/a>\./);
  assert.doesNotMatch(footer, /href="https?:\/\//, "footer links stay on this site");
  assert.doesNotMatch(footer, /namemog|tldeezy|snatch\.auction|tld\.reviews|namesilo\.com|saw\.com/i);
});

test("expired-today post: grace-period prices carry no 'is verified' lack wording (TAGS-SPEC rule 4)", () => {
  const post = posts().find((p) => p.slug === "domain-expired-what-to-do-today");
  const text = JSON.stringify(post);
  assert.doesNotMatch(text, /price is (not )?verified|neither grace-period price/i);
  assert.match(text, /check the grace-period price shown before you confirm/);
});
