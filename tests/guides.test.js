const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { GUIDES, HUBS, listGuideSlugs } = require("../server/guides/guide-content");
const { buildAuctionStore } = require("../server/candidate-store/auction-snapshot");
const {
  renderGuidePage,
  renderGuidesIndexPage,
  resolveGuideRoute,
} = require("../server/renderers/guides-renderer");
const { getCoreSitemapPaths, buildCoreSitemap, buildSitemapIndex } = require("../server/sitemap");

const BASE = "https://urlsnatcher.com";
const ROOT = path.join(__dirname, "..");

// Returns every schema node on the page, flattening a single @graph.
function jsonLdBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((match) => {
    const parsed = JSON.parse(match[1]);
    return parsed["@graph"] || [parsed];
  });
}

test("eight guides with unique slugs and complete decision sections", () => {
  assert.equal(GUIDES.length, 8);
  assert.equal(new Set(listGuideSlugs()).size, GUIDES.length + HUBS.length); // slugs unique across guides and hubs
  for (const guide of GUIDES) {
    assert.ok(guide.question.endsWith("?"), guide.slug);
    assert.ok(guide.answer.length >= 1 && guide.answer.length <= 3, guide.slug);
    assert.ok(guide.sections.some((section) => section.table), `${guide.slug} has a comparison table`);
    assert.ok(guide.checklist.length >= 3, guide.slug);
    assert.ok(guide.whenNot.length >= 2, guide.slug);
    assert.ok(guide.mistakes.length >= 3, guide.slug);
    assert.ok(guide.nextStep.length > 40, guide.slug);
    assert.ok(guide.faqs.length >= 3 && guide.faqs.length <= 5, guide.slug);
    assert.ok(guide.sources.length >= 1, guide.slug);
    assert.ok(guide.title.length <= 90, `${guide.slug} title length`);
  }
});

test("guide routes resolve only known slugs", () => {
  assert.deepEqual(resolveGuideRoute("/guides"), { type: "index" });
  assert.deepEqual(resolveGuideRoute("/guides/"), { type: "index" });
  assert.deepEqual(resolveGuideRoute("/guides/what-is-a-domain-backorder"), {
    type: "guide",
    slug: "what-is-a-domain-backorder",
  });
  assert.equal(resolveGuideRoute("/guides/not-a-guide"), null);
  assert.equal(resolveGuideRoute("/guides/../index.html"), null);
  assert.equal(resolveGuideRoute("/domains/x"), null);
});

test("each guide page renders H1 question, direct answer, canonical and schema", () => {
  for (const guide of GUIDES) {
    const html = renderGuidePage(guide.slug, BASE);
    assert.ok(html, guide.slug);
    const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/)[1];
    assert.equal(h1, guide.question.replace(/'/g, "&#39;"));
    assert.match(html, new RegExp(`<link rel="canonical" href="${BASE}/guides/${guide.slug}" />`));
    assert.match(html, /<meta name="robots" content="index,follow" \/>/);
    assert.match(html, /<meta name="description" content="[^"]{80,}" \/>/);
    assert.match(html, /class="guide-answer"/);
    for (const heading of ["Decision checklist", "When not to do it", "Common mistakes", "Next step", "Frequently asked questions"]) {
      assert.ok(html.includes(`<h2>${heading}</h2>`), `${guide.slug} ${heading}`);
    }
    assert.match(html, /<table>/);

    const types = jsonLdBlocks(html).map((block) => block["@type"]);
    assert.deepEqual(types.sort(), ["Article", "BreadcrumbList", "FAQPage", "Organization", "Organization", "WebSite"]);
    const article = jsonLdBlocks(html).find((block) => block["@type"] === "Article");
    assert.equal(article["@id"], `${BASE}/guides/${guide.slug}#article`);
    assert.deepEqual(article.publisher, { "@id": `${BASE}/#organization` });
    const faq = jsonLdBlocks(html).find((block) => block["@type"] === "FAQPage");
    assert.equal(faq.mainEntity.length, guide.faqs.length);
    const crumbs = jsonLdBlocks(html).find((block) => block["@type"] === "BreadcrumbList");
    assert.equal(crumbs.itemListElement[2].item, `${BASE}/guides/${guide.slug}`);
    assert.doesNotMatch(html, /localhost/);
  }
});

test("guides index links every guide and has breadcrumb schema", () => {
  const html = renderGuidesIndexPage(BASE);
  assert.match(html, /<link rel="canonical" href="https:\/\/urlsnatcher\.com\/guides" \/>/);
  for (const slug of listGuideSlugs()) {
    assert.ok(html.includes(`href="/guides/${slug}"`), slug);
  }
  const types = jsonLdBlocks(html).map((block) => block["@type"]);
  assert.ok(types.includes("CollectionPage"));
  assert.ok(types.includes("BreadcrumbList"));
});

test("guides are listed in the core sitemap, which the index lists", () => {
  const paths = getCoreSitemapPaths();
  assert.ok(paths.includes("/guides"));
  const xml = buildCoreSitemap({ port: 4173, isProduction: true });
  assert.match(xml, /<loc>https:\/\/urlsnatcher\.com\/guides<\/loc>/);
  for (const slug of listGuideSlugs()) {
    assert.ok(paths.includes(`/guides/${slug}`), slug);
    assert.ok(xml.includes(`<loc>https://urlsnatcher.com/guides/${slug}</loc>`), slug);
  }
  assert.match(buildSitemapIndex({ port: 4173, isProduction: true }), /sitemap-core\.xml/);
});

test("auction data stats are computed from NameSilo auction data", () => {
  const raw = [
    { domain: "alphaone.com", openingBid: 1, currentBid: 1, bidsQuantity: 0, auctionEndsOnUtc: "2026-06-13 08:00:00" },
    { domain: "betatwo.com", openingBid: 1, currentBid: 1, bidsQuantity: 0, auctionEndsOnUtc: "2026-06-13 08:00:00" },
    { domain: "gammathree.com", openingBid: 2, currentBid: 9, bidsQuantity: 3, auctionEndsOnUtc: "2026-06-14 08:00:00" },
  ];
  const { meta } = buildAuctionStore(raw, { fetchedAt: "2026-06-13T05:00:00Z", now: Date.parse("2026-06-13T06:00:00Z") });
  const stats = meta.stats;
  assert.equal(stats.total, 3);
  assert.equal(stats.zeroBids, 2);
  assert.equal(stats.withBids, 1);
  assert.equal(stats.maxBidCount, 3);
  assert.equal(stats.atMinimumOpening, 2);
  assert.equal(stats.openingMedian, 1);
  assert.equal(stats.bidPriceMax, 9);
  assert.equal(stats.lastEnd, "2026-06-14T08:00:00.000Z");

  const html = renderGuidePage("should-i-bid-on-a-domain-with-low-bid-count", BASE, { auctionData: meta });
  assert.match(html, /What our auction data shows/);
  assert.match(html, /2 of 3 \(66\.7%\)/);
  assert.match(html, /13 June 2026 at 05:00 UTC/);
  assert.match(html, /have since ended/);
  const opening = renderGuidePage("how-to-estimate-a-fair-bid-for-an-expired-domain", BASE, { auctionData: meta });
  assert.match(opening, /Opening bid, lowest/);
  const noData = renderGuidePage("should-i-bid-on-a-domain-with-low-bid-count", BASE, { auctionData: null });
  assert.doesNotMatch(noData, /What our auction data shows/);
});

test("homepage has a descriptive title, meta description and guide links", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.doesNotMatch(title, /Domain Fetch Lab/);
  assert.match(title, /Expired Domain Auctions/);
  assert.match(html, /<meta name="description" content="[^"]{80,}" \/>/);
  assert.match(html, /href="\/guides"/);
  // The homepage is a real landing page, not a redirect stub.
  assert.doesNotMatch(html, /http-equiv="refresh"/i);
  assert.doesNotMatch(html, /location\.replace/);
  assert.match(html, /<h1>/);
  assert.match(html, /href="\/experiments\/intent-fetch\/"/);
  const intentFetch = fs.readFileSync(path.join(ROOT, "experiments", "intent-fetch", "index.html"), "utf8");
  assert.match(intentFetch, /href="\/guides"/);
});

test("every guide has a Markdown version and a Copy page action", () => {
  const { renderGuideMarkdown } = require("../server/renderers/guides-renderer");
  for (const slug of listGuideSlugs()) {
    assert.deepEqual(resolveGuideRoute(`/guides/${slug}.md`), { type: "markdown", slug });
    const html = renderGuidePage(slug, BASE);
    assert.ok(html.includes(`data-copy-md="/guides/${slug}.md"`), `${slug} copy button`);
    assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="/guides/${slug}.md" />`), `${slug} alternate link`);
    const md = renderGuideMarkdown(slug, BASE);
    const guide = GUIDES.find((item) => item.slug === slug) || { question: md.split("\n")[0].slice(2) };
    assert.ok(md.startsWith(`# ${guide.question}\n`), slug);
    assert.ok(md.includes(`${BASE}/guides/${slug}`), `${slug} canonical URL in Markdown`);
    // Every HTML table row also appears in the Markdown version (live auction
    // statistics are HTML-only, so pages with a data section are skipped).
    if (!guide.dataSection) {
      const htmlRows = (html.match(/<tr[ >]/g) || []).length;
      const mdRows = (md.match(/^\| (?!---)/gm) || []).length;
      assert.equal(mdRows, htmlRows, `${slug}: Markdown and HTML table rows`);
    }
  }
  assert.equal(resolveGuideRoute("/guides/not-a-guide.md"), null);
});

test("backorder guide: harness layout, sourced platform facts and monitored answers", () => {
  const { PLATFORMS, FACT_ROWS, NOT_VERIFIED } = require("../server/guides/backorder-platforms");
  const { SOURCES } = require("../server/guides/guide-content");
  const guide = GUIDES.find((item) => item.slug === "what-is-a-domain-backorder");
  const html = renderGuidePage(guide.slug, BASE);
  // Three-paragraph opening, contract sentence last, no disclosure line (owner rule 2026-12-15).
  assert.equal(guide.answer.length, 3);
  const opening = html.slice(html.indexOf('<p class="guide-answer">'), html.indexOf('id="short-version"'));
  const markdown = require("../server/renderers/guides-renderer").renderGuideMarkdown(guide.slug, BASE);
  for (const block of guide.answerEvidence) {
    assert.ok(opening.includes(block.checked), block.checked);
    for (const key of block.sources) {
      assert.ok(opening.includes(SOURCES[key].url), key);
      assert.ok(markdown.slice(0, markdown.indexOf("## The short version")).includes(SOURCES[key].url), key);
    }
  }
  assert.match(opening, /href="#cost"/);
  assert.equal(guide.answer[2], "This guide explains how a domain backorder works, what happens at the backorder auction when several people want the same name, how the bidding works at each drop-catcher, and what each charges when you win.");
  // GSC overlap 2026-12-16: backorderguide.com owns "backorder services compared"; the guide links there near the top.
  assert.ok(guide.answerLink.some((part) => part.href === "https://backorderguide.com/"));
  assert.doesNotMatch(guide.title, /Services Compared/);
  assert.match(html, /URL Snatcher is run by NameSilo/);
  // "The short version" is the first section and holds a table.
  assert.equal(guide.sections[0].heading, "The short version");
  assert.ok(guide.sections[0].table && guide.sections[0].picks.length === PLATFORMS.length);
  // Every platform card: who it's for / isn't for, fees, micro-table, bottom line.
  for (const platform of PLATFORMS) {
    assert.ok(html.includes(`id="platform-${platform.key}"`), platform.key);
    for (const row of FACT_ROWS) {
      const fact = platform.facts[row.key];
      assert.ok(fact, `${platform.key}.${row.key}`);
      // A value is either "Not verified" or backed by a known source.
      if (fact.value !== NOT_VERIFIED) assert.ok(fact.sources.length && fact.sources.every((key) => SOURCES[key]), `${platform.key}.${row.key}`);
      assert.notEqual(fact.value, "✗", "unknown is never shown as ✗");
    }
    assert.ok(platform.whoFor && platform.whoNot && platform.bottomLine, platform.key);
  }
  assert.equal((html.match(/<strong>Who it&#39;s for:<\/strong>/g) || []).length, PLATFORMS.length);
  assert.equal((html.match(/<strong>Who it isn&#39;t for:<\/strong>/g) || []).length, PLATFORMS.length);
  // Unverified marketing claims stay off the page.
  for (const banned of [/76,740/, /Accredited 2009/i, /6M\+/, /465\+/, /utilitarian/i, /\bthe best\b/i, /#1\b/, /recommended/i]) {
    assert.doesNotMatch(html, banned);
  }
  // Monitored questions (citations/tld_hubs/pages.json, urlsnatcher.com-domain-backorders).
  const text = html.replace(/<[^>]+>/g, " ");
  assert.match(text, /How does a domain backorder work\?/);
  assert.match(text, /30 days/);
  assert.match(text, /5 days/);
  assert.match(text, /auction/);
  assert.doesNotMatch(text, /\$59/); // DropCatch price stays Not verified until a primary fee page is captured.
  assert.match(text, /only charged|pay nothing|costs nothing/);
  assert.match(text, /What happens if several people backorder the same domain\?/);
  assert.match(text, /GoDaddy stopped selling new domain backorders/);
});

test("hub page: answer-first structure, stable anchors, sourced facts and schema", () => {
  assert.equal(HUBS.length, 1);
  for (const hub of HUBS) {
    const html = renderGuidePage(hub.slug, BASE);
    assert.equal((html.match(/<h1>/g) || []).length, 1, hub.slug);
    assert.match(html, new RegExp(`<link rel="canonical" href="${BASE}/guides/${hub.slug}" />`));
    assert.ok(hub.title.length < 60, "title under 60 characters before the brand");
    assert.ok(hub.description.length >= 140 && hub.description.length <= 160, "meta description length");
    const words = hub.answer[0].split(/\s+/).length;
    assert.ok(words >= 40 && words <= 60, `direct answer is ${words} words`);
    assert.ok(hub.keyFacts.length >= 3 && hub.keyFacts.length <= 6);
    assert.ok(hub.faqs.length >= 6 && hub.faqs.length <= 10);
    // Every fact block names at least one known source.
    const { SOURCES } = require("../server/guides/guide-content");
    for (const block of [...hub.keyFacts, ...hub.sections]) {
      assert.ok(block.sources.length >= 1 && block.sources.every((key) => SOURCES[key]), block.id || block.text);
    }
    // Every H2 has a stable id, and every contents link points at one.
    const h2s = [...html.matchAll(/<h2([^>]*)>/g)].map((match) => match[1]);
    assert.ok(h2s.every((attrs) => /id="[a-z0-9-]+"/.test(attrs)));
    const ids = new Set([...html.matchAll(/<h2 id="([^"]+)"/g)].map((match) => match[1]));
    for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(anchor), anchor);
    assert.ok(html.includes("<table>") && html.includes("<ol>"));
    assert.match(html, /Last updated <time datetime="\d{4}-\d{2}-\d{2}">/);
    assert.match(html, /URL Snatcher is run by NameSilo/);
    for (const slug of hub.related) assert.ok(html.includes(`href="/guides/${slug}"`), slug);

    const nodes = jsonLdBlocks(html);
    const article = nodes.find((block) => block["@type"] === "Article");
    assert.equal(article.datePublished, hub.published);
    assert.equal(article.dateModified, hub.modified);
    assert.ok(article.author);
    const faq = nodes.find((block) => block["@type"] === "FAQPage");
    assert.deepEqual(faq.mainEntity.map((item) => item.name), hub.faqs.map((item) => item.q));
    assert.ok(nodes.some((block) => block["@type"] === "BreadcrumbList"));
  }
});

test("hubs are on the guides index but not in the guide footer navigation", () => {
  const index = renderGuidesIndexPage(BASE);
  const guidePage = renderGuidePage("what-is-a-domain-backorder", BASE);
  for (const hub of HUBS) {
    assert.ok(index.includes(`href="/guides/${hub.slug}"`), hub.slug);
    assert.ok(!guidePage.includes(`/guides/${hub.slug}`), `${hub.slug} not linked from guide pages yet`);
  }
});

test("every guide has a Markdown version and a Copy page action", () => {
  const { renderGuideMarkdown } = require("../server/renderers/guides-renderer");
  for (const slug of listGuideSlugs()) {
    assert.deepEqual(resolveGuideRoute(`/guides/${slug}.md`), { type: "markdown", slug });
    const html = renderGuidePage(slug, BASE);
    assert.ok(html.includes(`data-copy-md="/guides/${slug}.md"`), `${slug} copy button`);
    assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="/guides/${slug}.md" />`), `${slug} alternate link`);
    const md = renderGuideMarkdown(slug, BASE);
    const guide = GUIDES.find((item) => item.slug === slug) || { question: md.split("\n")[0].slice(2) };
    assert.ok(md.startsWith(`# ${guide.question}\n`), slug);
    assert.ok(md.includes(`${BASE}/guides/${slug}`), `${slug} canonical URL in Markdown`);
    // Every HTML table row also appears in the Markdown version (live auction
    // statistics are HTML-only, so pages with a data section are skipped).
    if (!guide.dataSection) {
      const htmlRows = (html.match(/<tr[ >]/g) || []).length;
      const mdRows = (md.match(/^\| (?!---)/gm) || []).length;
      assert.equal(mdRows, htmlRows, `${slug}: Markdown and HTML table rows`);
    }
  }
  assert.equal(resolveGuideRoute("/guides/not-a-guide.md"), null);
});

test("hub: harness opening, short version, sourced custody check and frozen questions", () => {
  const { REGISTRARS, ROWS, NOT_VERIFIED, CUSTODY_SOURCES } = require("../server/guides/registrar-custody");
  const { SOURCES } = require("../server/guides/guide-content");
  const { renderGuideMarkdown } = require("../server/renderers/guides-renderer");
  const hub = HUBS[0];
  const html = renderGuidePage(hub.slug, BASE);
  assert.equal(hub.answer.length, 3);
  assert.match(hub.answer[2], /^This guide compares .*what each option does better, where it falls short, and who it's actually for\.$/);
  assert.doesNotMatch(html, /guide-disclosure|Disclosure:/);
  // "The short version" comes straight after the opening, before key facts.
  assert.equal(hub.sections[0].id, "short-version");
  assert.ok(html.indexOf('id="short-version"') < html.indexOf('aria-label="Key facts"'));
  // Custody table: every registrar has a value for every row; values are
  // sourced and dated, or "Not verified" (never a bare ✗ for unknowns).
  for (const registrar of REGISTRARS) {
    for (const row of ROWS) {
      const cell = registrar.cells[row.key];
      assert.ok(cell, `${registrar.key}.${row.key}`);
      if (cell.value === NOT_VERIFIED) continue;
      assert.ok(CUSTODY_SOURCES[cell.source] && SOURCES[cell.source], `${registrar.key}.${row.key} source`);
      assert.match(cell.checked, /^2026-\d{2}-\d{2}$/);
    }
    assert.ok(registrar.whoFor && registrar.whoNot, registrar.key);
    assert.ok(html.includes(`id="custody-${registrar.key}"`), registrar.key);
  }
  assert.ok(html.includes('id="custody-check"') && html.includes('class="guide-table guide-micro"'));
  assert.equal((html.match(/<strong>Who it&#39;s for:<\/strong>/g) || []).length, REGISTRARS.length);
  assert.equal((html.match(/<strong>Who it isn&#39;t for:<\/strong>/g) || []).length, REGISTRARS.length);
  for (const banned of [/76,740/, /Accredited 2009/i, /6M\+/, /465\+/, /utilitarian/i, /\bthe best\b/i, /#1\b/, /recommended/i, /\$11\.05|\$8\.75|\$8\.50|\$8\.25|\$7\.75/]) {
    assert.doesNotMatch(html, banned);
  }
  // Frozen prelaunch questions (analysis/hub1-urlsnatcher-2026-11-12/page-config.json).
  const text = html.replace(/<[^>]+>/g, " ");
  assert.match(text, /30 days/);
  assert.match(text, /5 days/);
  assert.match(text, /pendingDelete/);
  assert.match(text, /released for registration|available for registration/);
  assert.match(text, /depends on the registrar|set by each registrar/i);
  assert.match(text, /Can I transfer a domain that is in the redemption period\?\s+No\./);
  assert.match(text, /expired-domain auction/);
  // The Markdown copy carries the same tables.
  const md = renderGuideMarkdown(hub.slug, BASE);
  assert.match(md, /\| Capability \| Cloudflare \| Dynadot \| GoDaddy \| NameSilo \| Porkbun \|/);
  assert.match(md, /^## The short version/m);
});

// Owner links and JSON-LD citation/mentions (BRIEF-inline-citations 2026-12-05).
test("guides: owner links deep only, on 25-35% of guide pages, each with 2+ neutral authorities; citation and mentions in the first 32KB", () => {
  const { isOwnerUrl, isOwnerHomepage } = require("../server/blog/store");
  const { renderGuideMarkdown } = require("../server/renderers/guides-renderer");
  const NEUTRAL_AUTHORITY = /(^|\.)(icann\.org|icann-nsp\.my\.site\.com|iana\.org|rfc-editor\.org|developers\.google\.com)$/;
  const pages = [...HUBS, ...GUIDES];
  const linking = pages.filter((guide) => guide.linkOwner === true);
  const share = linking.length / pages.length;
  assert.ok(share >= 0.25 && share <= 0.35, `guide owner-link share ${linking.length}/${pages.length}`);
  for (const guide of pages) {
    const html = renderGuidePage(guide.slug, BASE, { auctionData: null });
    const article = html.slice(html.indexOf("<article>"), html.indexOf("</article>"));
    const hrefs = [...article.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    for (const href of [...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((match) => match[1])) assert.ok(!isOwnerHomepage(href), `${guide.slug}: owner homepage link ${href}`);
    const owner = hrefs.filter(isOwnerUrl);
    const md = renderGuideMarkdown(guide.slug, BASE);
    if (guide.linkOwner) {
      assert.ok(owner.length >= 1, `${guide.slug}: flagged linkOwner but links no owner page`);
      assert.ok(new Set(hrefs.filter((href) => NEUTRAL_AUTHORITY.test(new URL(href).hostname))).size >= 2, `${guide.slug}: 2+ neutral authorities`);
    } else {
      assert.deepEqual(owner, [], `${guide.slug}: owner links on a guide not flagged linkOwner`);
      assert.doesNotMatch(md, /\]\(https:\/\/(www\.|mcp\.)?(namesilo\.com|catch\.club)/, `${guide.slug}: owner links in Markdown`);
    }
    const graphs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(Buffer.byteLength(html.slice(0, graphs[0].index + graphs[0][0].length)) < 32768, `${guide.slug}: JSON-LD within 32KB`);
    const node = jsonLdBlocks(html).find((block) => block["@type"] === "Article");
    assert.deepEqual(new Set(node.citation.map((item) => item.url)), new Set(hrefs), `${guide.slug}: citation = external body links`);
    assert.ok(node.mentions.length >= 2, `${guide.slug}: mentions`);
    for (const item of node.mentions.filter((entry) => !entry["@id"])) assert.ok(item["@type"] === "Organization" && item.url, `${guide.slug}: ${item.name}`);
  }
});

test("guides: the site footer names NameSilo without a link and carries no hub links", () => {
  const html = renderGuidePage("what-is-a-domain-backorder", BASE);
  const footer = html.slice(html.indexOf('<footer class="site-footer">'));
  assert.match(footer, /is run by NameSilo\. <a href="\/about\/">/);
  assert.doesNotMatch(footer, /href="https?:\/\//);
  assert.doesNotMatch(footer, /namemog|tldeezy|snatch\.auction|tld\.reviews|namesilo\.com/i);
});

// GSC queries (Nov 12-Dec 9): "backorder domain", "backorder a domain name",
// "best domain backorder service", "dropcatch backorder". Answer them first.
test("backorder guide: definition lead, services compared table and search-matched FAQ", () => {
  const { SERVICES_COMPARED, PLATFORMS, NOT_VERIFIED } = require("../server/guides/backorder-platforms");
  const { SOURCES } = require("../server/guides/guide-content");
  const { renderGuideMarkdown } = require("../server/renderers/guides-renderer");
  const guide = GUIDES.find((item) => item.slug === "what-is-a-domain-backorder");
  const html = renderGuidePage(guide.slug, BASE);
  const md = renderGuideMarkdown(guide.slug, BASE);

  // Lead: a direct definition and the verified prices within the first ~60 words.
  assert.match(guide.answer[0], /^A domain backorder is /);
  const first60 = guide.answer[0].split(/\s+/).slice(0, 66).join(" ");
  for (const price of ["$99", "20% commission"]) assert.ok(first60.includes(price), price);
  // "Best backorder service" intent: the lead names how the services differ, from
  // the computed tags (TAGS-SPEC rule 1), with no lack disclaimers (rule 4).
  const { servicesTags } = require("../server/guides/backorder-platforms");
  for (const tag of servicesTags().tags.filter((item) => item.mode === "badge")) {
    assert.ok(guide.answer[0].includes(`${tag.label} at `), tag.slug);
    for (const service of tag.services) assert.ok(guide.answer[0].includes(service.name), `${tag.slug} ${service.name}`);
  }
  assert.doesNotMatch(guide.answer[0], /not verified|doesn't offer|lacks|not available|\bno \.com\b|\bbest\b/i);

  // Table: every service the repo has data for, each with a source and a checked date.
  const section = guide.sections.find((item) => item.id === "services-compared");
  assert.equal(section.heading, "Backorder services compared");
  assert.equal(guide.sections[1], section);
  const names = section.table.rows.map((row) => row[0]);
  for (const platform of PLATFORMS) assert.ok(names.includes(platform.name), platform.name);
  for (const name of ["GoDaddy", "Name.com", "NameJet", "SnapNames"]) assert.ok(names.includes(name), name);
  for (const row of SERVICES_COMPARED) {
    assert.ok(SOURCES[row.source.key], row.name);
    assert.match(row.checked, /^\d{1,2} [A-Z][a-z]{2} 2026$/);
    // A verified price must match the platform's sourced "when you win" fact.
    const platform = PLATFORMS.find((item) => item.key === row.platform);
    if (platform && !row.price.startsWith(NOT_VERIFIED)) {
      for (const figure of row.price.match(/\$\d+|\d+%/g) || []) assert.ok(platform.facts.win.value.includes(figure), `${row.name} ${figure}`);
    }
    if (platform && row.successOnly.startsWith("Yes")) assert.match(platform.facts.upfront.value, /^None/, row.name);
  }
  // Ordered by the stated rule (group, then alphabetical) with ties named.
  const sorted = [...SERVICES_COMPARED].sort((a, b) => a.group - b.group || a.name.localeCompare(b.name));
  assert.deepEqual(SERVICES_COMPARED.map((row) => row.name), sorted.map((row) => row.name));
  assert.match(section.lead.join(" "), /Ranking rule:/);
  assert.match(section.lead.join(" "), /Ties: catch\.club and Park\.io/);
  assert.ok(html.includes('class="guide-table guide-services"'));
  assert.match(md, /\| Service \| Price if the catch succeeds \| Charged only on success\? \| If several people backorder \| Source \| Checked \|/);

  // Sister-site link, in the HTML and the Markdown copy.
  assert.ok(html.includes('<a href="https://backorderguide.com/backorder-services-compared">full comparison of backorder services</a>'));
  assert.ok(md.includes("[full comparison of backorder services](https://backorderguide.com/backorder-services-compared)"));

  // FAQ mirrors the searches; 25-65 words each; JSON-LD matches the visible text.
  const questions = guide.faqs.map((faq) => faq.q);
  for (const q of ["How do I backorder a domain?", "How much does a domain backorder cost?", "Which domain backorder service should I use?", "What is a DropCatch backorder?"]) {
    assert.ok(questions.includes(q), q);
  }
  for (const faq of guide.faqs) {
    const words = faq.a.split(/\s+/).length;
    assert.ok(words >= 25 && words <= 65, `${faq.q}: ${words} words`);
    assert.ok(html.includes(`<p>${faq.a.replace(/&/g, "&amp;").replace(/'/g, "&#39;")}</p>`), faq.q);
  }
  const faqNode = jsonLdBlocks(html).find((block) => block["@type"] === "FAQPage");
  assert.deepEqual(faqNode.mainEntity.map((item) => [item.name, item.acceptedAnswer.text]), guide.faqs.map((faq) => [faq.q, faq.a]));
  assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ""), /\bbest\b/i);
});
