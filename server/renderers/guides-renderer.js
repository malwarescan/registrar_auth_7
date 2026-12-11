const { DEFAULT_PUBLIC_BASE_URL } = require("../public-url");
const { blankFiller } = require("../blank-cell");
const { getAuctionDataMeta } = require("../candidate-store/auction-snapshot");
const { describeAuctionData } = require("./auction-data-label");
const { GUIDES, HUBS, SOURCES, PUBLISHED, MODIFIED, getGuide } = require("../guides/guide-content");
const { SITE_NAME, orgId, websiteId } = require("../site-identity");
const { renderPageDocument } = require("./site-layout");
const { renderGuideMarkdown } = require("./guide-markdown");
const { renderRelatedArticleItems } = require("../blog/related-articles");
const { isOwnerUrl } = require("../blog/store");
const { citationNodes, mentionNodes } = require("../schema-mentions");
const { listAnswersForPillar } = require("../answers/answers-content");
const { badgeHtml, TAG_STYLES } = require("../tags/backorder-service-tags");
const GUIDES_INDEX_TITLE = "Expired Domain Auction Guides: Backorders, Bidding and Due Diligence";
const GUIDES_INDEX_DESCRIPTION =
  "Decision guides for buying expired domains: how auctions and backorders work, what to check before bidding, how to set a fair maximum bid, and when a new domain is the better choice.";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonLdScript(payload) {
  return `<script type="application/ld+json">${JSON.stringify(payload).replace(/<\/script/gi, "<\\/script")}</script>`;
}

function formatPercent(part, total) {
  return `${((part / total) * 100).toFixed(1)}%`;
}

function formatUsd(value) {
  return `$${Number(value).toFixed(Number.isInteger(Number(value)) ? 0 : 2)}`;
}

// Figures come from the NameSilo auction data currently loaded (the committed
// snapshot, or live API data when NAMESILO_API_KEY is set), as they stood when
// that data was fetched.
function renderBidCountSection(meta, label) {
  const stats = meta.stats;
  return `<section class="guide-section guide-data">
        <h2>What our auction data shows</h2>
        <p>${escapeHtml(label.sentence)}</p>
        <table>
          <thead><tr><th>Bid activity when the data was fetched</th><th>Auctions</th></tr></thead>
          <tbody>
            <tr><td>No bids yet</td><td>${stats.zeroBids.toLocaleString("en-US")} of ${stats.total.toLocaleString("en-US")} (${formatPercent(stats.zeroBids, stats.total)})</td></tr>
            <tr><td>At least one bid</td><td>${stats.withBids.toLocaleString("en-US")} of ${stats.total.toLocaleString("en-US")} (${formatPercent(stats.withBids, stats.total)})</td></tr>
            <tr><td>Most bids on a single auction</td><td>${stats.maxBidCount}</td></tr>
          </tbody>
        </table>
        <p>So a domain with no bids a day or two before its auction ends is in the large majority, not an outlier. A zero bid count says that few people have looked, not that something is wrong with the name; your own checks have to answer that. The auctions that do have bids are listed on our <a href="/auctions/with-bids">auctions with bids</a> page.</p>
      </section>`;
}

function renderOpeningBidSection(meta, label) {
  const stats = meta.stats;
  const bidRows =
    stats.withBids > 0
      ? `<tr><td>Current bid, median of the ${stats.withBids.toLocaleString("en-US")} auctions with bids</td><td>${escapeHtml(formatUsd(stats.bidPriceMedian))}</td></tr>
            <tr><td>Current bid, highest</td><td>${escapeHtml(formatUsd(stats.bidPriceMax))}</td></tr>`
      : "";
  return `<section class="guide-section guide-data">
        <h2>What opening bids look like in our latest data</h2>
        <p>These figures cover all ${stats.total.toLocaleString("en-US")} NameSilo expired-domain auctions in the data we fetched on ${escapeHtml(label.fetchedLabel)} (the data is described in full in the <a href="/guides/should-i-bid-on-a-domain-with-low-bid-count">low bid count guide</a>). Only ${stats.withBids.toLocaleString("en-US")} had any bids at that point, so almost all of these amounts are starting prices, not prices anyone agreed to pay.${label.stale ? " Every one of these auctions has since closed." : ""}</p>
        <table>
          <thead><tr><th>Bid</th><th>Amount</th></tr></thead>
          <tbody>
            <tr><td>Opening bid, lowest (${stats.atMinimumOpening.toLocaleString("en-US")} auctions opened here)</td><td>${escapeHtml(formatUsd(stats.openingMin))}</td></tr>
            <tr><td>Opening bid, median</td><td>${escapeHtml(formatUsd(stats.openingMedian))}</td></tr>
            <tr><td>Opening bid, highest</td><td>${escapeHtml(formatUsd(stats.openingMax))}</td></tr>
            ${bidRows}
          </tbody>
        </table>
        <p>An opening bid is the floor the auction starts from, not an estimate of value, so it cannot anchor your maximum. Work out your number with the method above and treat the opening bid only as the least you would pay.</p>
      </section>`;
}

function renderSnapshotSection(meta, kind = "bid-count") {
  const label = describeAuctionData(meta);
  if (!label) return "";
  return kind === "opening-bids" ? renderOpeningBidSection(meta, label) : renderBidCountSection(meta, label);
}

// Inline text: a plain string, or an array of strings, { text, href } links
// (a source link when source: true) and { tag } computed row-tag badges.
// Everything is escaped.
function renderInline(value) {
  if (Array.isArray(value)) return value.map(renderInline).join("");
  if (value && typeof value === "object" && value.tag) return badgeHtml(value.tag);
  if (value && typeof value === "object" && value.href) {
    const rel = value.source ? ' rel="nofollow noopener"' : "";
    return `<a href="${escapeHtml(value.href)}"${rel}>${escapeHtml(value.text)}</a>`;
  }
  return escapeHtml(value);
}

function renderTable(table) {
  const head = table.headers.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("");
  // rowTags (computed tag slugs per row) become data-tags on the row.
  const rows = table.rows
    .map((row, index) => {
      const tags = table.rowTags?.[index] || [];
      const attr = tags.length ? ` data-tags="${escapeHtml(tags.join(" "))}"` : "";
      return `<tr${attr}>${row.map((cell) => `<td>${renderInline(blankFiller(cell))}</td>`).join("")}</tr>`;
    })
    .join("");
  const cls = table.className ? `guide-table ${table.className}` : "guide-table";
  return `<div class="${escapeHtml(cls)}"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderList(items, ordered = false, className = "") {
  const tag = ordered ? "ol" : "ul";
  const cls = className ? ` class="${escapeHtml(className)}"` : "";
  return `<${tag}${cls}>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</${tag}>`;
}

// A source as a link, or as its plain label when it is a NameSilo, saw.com or
// catch.club page on a guide not flagged linkOwner.
function sourceHtml(source, linkOwner) {
  if (!linkOwner && isOwnerUrl(source.url)) return escapeHtml(source.label);
  return `<a href="${escapeHtml(source.url)}" rel="nofollow noopener">${escapeHtml(source.label)}</a>`;
}

// Per-section source links, shown under the facts they support.
function renderSectionSources(section, linkOwner) {
  const links = (section.sources || [])
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => sourceHtml(source, linkOwner));
  if (!links.length) return "";
  const checked = section.checked ? `, checked ${escapeHtml(section.checked)}` : "";
  return `<p class="guide-meta">Source${links.length > 1 ? "s" : ""}${checked}: ${links.join("; ")}</p>`;
}

// 2-column micro-table: capability (with a one-line caption) | one column per
// option. Cells hold only a sourced value, a check mark or a blank.
function renderMicroTable(micro) {
  const head = ["Capability", ...micro.columns].map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("");
  const rows = micro.rows
    .map(
      (row) =>
        `<tr><th scope="row"><strong>${escapeHtml(row.label)}</strong>${row.caption ? `<br /><span class="guide-meta">${escapeHtml(row.caption)}</span>` : ""}</th>${row.cells
          .map((cell) => `<td>${escapeHtml(blankFiller(cell))}</td>`)
          .join("")}</tr>`
    )
    .join("");
  return `<div class="guide-table guide-micro"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// Option card: chips, what it is, how fees work, micro-table, bottom line.
function renderCard(card, index, linkOwner) {
  const chips = (card.chips || [])
    .map((chip) => `<li><strong>${escapeHtml(chip.label)}:</strong> ${escapeHtml(chip.text)}</li>`)
    .join("");
  const parts = [`<h3${card.id ? ` id="${escapeHtml(card.id)}"` : ""}>${index + 1}. ${escapeHtml(card.name)}</h3>`];
  if (chips) parts.push(`<ul class="guide-chips">${chips}</ul>`);
  (card.blocks || []).forEach((block) => {
    if (block.heading) parts.push(`<h4>${escapeHtml(block.heading)}</h4>`);
    (block.paragraphs || []).forEach((text) => parts.push(`<p>${escapeHtml(text)}</p>`));
    if (block.list) parts.push(renderList(block.list));
  });
  if (card.micro) parts.push(renderMicroTable(card.micro));
  if (card.bottomLine) parts.push(`<p><strong>Bottom line:</strong> ${escapeHtml(card.bottomLine)}</p>`);
  parts.push(renderSectionSources(card, linkOwner));
  return `<section class="guide-card">${parts.join("\n")}</section>`;
}

function renderSection(section, linkOwner) {
  // Sections may carry a stable id so other pages can link to them.
  const id = section.id ? ` id="${escapeHtml(section.id)}"` : "";
  const parts = [`<h2${id}>${escapeHtml(section.heading)}</h2>`];
  // Lead paragraphs answer the heading first, before any list or table.
  (section.lead || []).forEach((text) => parts.push(`<p>${renderInline(text)}</p>`));
  const paragraphs = section.paragraphs || [];
  // Lead-in paragraphs precede ordered steps; otherwise notes follow the table.
  if (section.ordered) {
    paragraphs.forEach((text) => parts.push(`<p>${renderInline(text)}</p>`));
    parts.push(renderList(section.ordered, true));
  }
  if (section.list) parts.push(renderList(section.list));
  if (section.table) parts.push(renderTable(section.table));
  // Computed tag summary sentences sit right under the table they describe.
  if (section.tagSummary) parts.push(renderList(section.tagSummary, false, "tag-summary"));
  if (section.micro) parts.push(renderMicroTable(section.micro));
  if (section.picks) {
    parts.push(
      `<ul class="guide-picks">${section.picks
        .map((pick) => `<li><strong>${escapeHtml(pick.name)}:</strong> ${escapeHtml(pick.text)}</li>`)
        .join("")}</ul>`
    );
  }
  if (section.cards) parts.push(section.cards.map((card, index) => renderCard(card, index, linkOwner)).join("\n"));
  if (!section.ordered) paragraphs.forEach((text) => parts.push(`<p>${renderInline(text)}</p>`));
  parts.push(renderSectionSources(section, linkOwner));
  return `<section class="guide-section">${parts.join("\n")}</section>`;
}

function guideUrl(baseUrl, slug) {
  return `${baseUrl}/guides/${slug}`;
}

function buildBreadcrumbSchema(baseUrl, items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function buildFaqSchema(faqs) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}

function articleId(baseUrl, slug) {
  return `${guideUrl(baseUrl, slug)}#article`;
}

function buildArticleSchema(baseUrl, guide) {
  const url = guideUrl(baseUrl, guide.slug);
  return {
    "@type": "Article",
    "@id": articleId(baseUrl, guide.slug),
    headline: guide.question,
    description: guide.description,
    url,
    image: `${baseUrl}/assets/domain-og-default.png`,
    mainEntityOfPage: { "@type": "WebPage", "@id": url, isPartOf: { "@id": websiteId(baseUrl) } },
    isPartOf: { "@id": `${baseUrl}/guides#collection` },
    about: { "@type": "Thing", name: "Expired domain auction", sameAs: "https://en.wikipedia.org/wiki/Domain_drop_catching" },
    datePublished: PUBLISHED,
    dateModified: guide.modified || MODIFIED,
    author: { "@id": orgId(baseUrl) },
    publisher: { "@id": orgId(baseUrl) },
    inLanguage: "en",
  };
}

const PAGE_STYLES = `
      body { background: #f8f7f4; color: #111827; }
      .guide-main { max-width: 820px; margin: 0 auto; padding: 24px 20px 48px; font: 16px/1.65 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .guide-crumbs { font-size: 13px; color: #6b7280; margin: 0 0 12px; }
      .guide-crumbs a, .guide-main a { color: #0044ff; }
      .guide-main h1 { margin: 0 0 16px; font-size: 2rem; line-height: 1.2; }
      .guide-answer { font-size: 1.08rem; color: #1f2937; }
      .citation-guide h1 { max-width: 25ch; font-size: clamp(1.9rem, 5vw, 3.4rem); line-height: 1.1; letter-spacing: -.04em; }
      .citation-guide .guide-answer { padding: 18px 20px; background: #2c2532; color: #faf2f6; border-radius: 4px; }
      .citation-guide .guide-answer a { color: #f8cce8; }
      .citation-guide .guide-sources { padding-top: 12px; border-top: 1px solid #d7d1d5; }
      .guide-meta { font-size: 13px; color: #6b7280; }
      .guide-section { margin: 32px 0; }
      .guide-section h2 { margin: 0 0 12px; font-size: 1.35rem; }
      .guide-table { overflow-x: auto; }
      .guide-main table { border-collapse: collapse; width: 100%; background: #fff; font-size: 14px; }
      .guide-main th, .guide-main td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; vertical-align: top; }
      .guide-main th { background: #f3f4f6; }
      .guide-next { background: #fff; border: 1px solid #e5e7eb; border-left: 4px solid #0044ff; border-radius: 8px; padding: 12px 16px; }
      .guide-faq h3 { font-size: 1.05rem; margin: 18px 0 4px; }
      .guide-list { list-style: none; padding: 0; }
      .guide-list li { margin: 0 0 16px; }
      .guide-sources { font-size: 14px; }
      .guides-nav { max-width: 820px; margin: 0 auto; padding: 16px 20px 40px; border-top: 1px solid #e5e7eb; font: 14px/1.6 Inter, -apple-system, sans-serif; }
      .guides-nav ul { padding-left: 18px; }
      .guides-nav a { color: #0044ff; }
      .guide-actions { display: flex; gap: 12px; align-items: center; font-size: 13px; margin: 0 0 16px; }
      .guide-actions button { font: inherit; padding: 4px 10px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; cursor: pointer; }
      .guide-disclosure { font-size: 14px; color: #374151; border-left: 3px solid #d1d5db; padding-left: 12px; }
      .guide-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 4px 16px 8px; margin: 20px 0; }
      .guide-card h3 { font-size: 1.15rem; margin: 14px 0 8px; }
      .guide-card h4 { font-size: 1rem; margin: 14px 0 4px; }
      .guide-chips { list-style: none; padding: 0; font-size: 14px; }
      .guide-chips li { margin: 0 0 6px; }
      .guide-micro th[scope="row"] { background: #fafafa; font-weight: normal; width: 40%; }
      .guide-services table { table-layout: fixed; }
      .guide-services td { overflow-wrap: anywhere; }
      .guide-services th:nth-child(1) { width: 15%; }
      .guide-services th:nth-child(2) { width: 22%; }
      .guide-services th:nth-child(3) { width: 18%; }
      .guide-services th:nth-child(4) { width: 22%; }
      .guide-services th:nth-child(5) { width: 13%; }
      .guide-services th:nth-child(6) { width: 10%; }${TAG_STYLES}`;

// "Copy page" copies the Markdown version (/guides/<slug>.md). The page itself
// is complete without JavaScript; the button only adds a clipboard shortcut.
const COPY_PAGE_SCRIPT = `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy-md]");if(!b)return;var u=b.getAttribute("data-copy-md");fetch(u).then(function(r){return r.text()}).then(function(t){return navigator.clipboard.writeText(t)}).then(function(){b.textContent="Copied"},function(){window.location.href=u})});</script>`;

function markdownPath(slug) {
  return `/guides/${slug}.md`;
}

function renderPageActions(slug) {
  const md = escapeHtml(markdownPath(slug));
  return `<p class="guide-actions"><button type="button" data-copy-md="${md}">Copy page</button> <a href="${md}" type="text/markdown">View as Markdown</a></p>
        ${COPY_PAGE_SCRIPT}`;
}

function renderGuidesNav(currentSlug = null) {
  const links = GUIDES.map((guide) =>
    guide.slug === currentSlug
      ? `<li aria-current="page">${escapeHtml(guide.question)}</li>`
      : `<li><a href="/guides/${escapeHtml(guide.slug)}">${escapeHtml(guide.question)}</a></li>`
  ).join("");
  return `<footer class="guides-nav">
      <nav aria-label="Expired domain guides">
        <strong><a href="/guides">Expired domain guides</a></strong>
        <ul>${links}</ul>
        <p><a href="/experiments/intent-fetch/">Domain finder</a> · <a href="/methodology/">Methodology</a> · <a href="/data/">Data</a></p>
      </nav>
    </footer>`;
}

function renderDocument({ title, description, canonical, schemas, body, currentSlug, ogType = "article", baseUrl, extraHead = "" }) {
  return renderPageDocument({
    title,
    description,
    canonical,
    robots: "index,follow",
    ogType,
    baseUrl,
    nodes: schemas,
    extraHead,
    styles: PAGE_STYLES,
    body: `    <main class="guide-main${["expired-domains-backorder-guide", "what-is-a-domain-backorder"].includes(currentSlug) ? " citation-guide" : ""}">
${body}
    </main>
    ${renderGuidesNav(currentSlug)}`,
    currentPath: "/guides",
    bodyClass: "snatch-app guides-page",
  });
}

function sourceLinks(keys, linkOwner) {
  return keys
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => sourceHtml(source, linkOwner))
    .join("; ");
}

/** The external links in rendered article HTML, as { url, name }. */
function htmlLinks(html) {
  return [...html.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]*)<\/a>/g)].map((match) => ({
    url: match[1].replace(/&amp;/g, "&"),
    name: match[2].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
  }));
}

/** Visible text of rendered article HTML (tags and the JSON-LD stripped). */
function htmlText(html) {
  return html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'");
}

/** Article citation (external URLs the body links) and mentions (organizations it names). */
function withCitations(article, body) {
  return { ...article, citation: citationNodes(htmlLinks(body)), mentions: mentionNodes(htmlText(body)) };
}

// Ids of the fixed hub sections. Never change an id once it is live.
const HUB_FIXED_SECTIONS = [
  { id: "faq", heading: "Frequently asked questions" },
  { id: "related-guides", heading: "Related guides" },
  { id: "related-articles", heading: "Related articles" },
  { id: "sources", heading: "Sources" },
];

// Approved /blog posts that share the guide's topics (server/blog/related-articles.js).
function renderRelatedArticles(slug) {
  const items = renderRelatedArticleItems(slug);
  if (!items) return "";
  return `<section class="guide-section">
          <h2 id="related-articles">Related articles</h2>
          <ul>${items}</ul>
          <p><a href="/blog">All articles</a></p>
        </section>`;
}

// Server-rendered links down to the /answers pages whose pillar is this hub.
function renderHubAnswers(hub) {
  const answers = listAnswersForPillar(hub.slug);
  if (!answers.length) return "";
  return `<section class="guide-section">
          <h2 id="answers">Answers</h2>
          <p>Short answers to single questions on this topic, each checked against official pages.</p>
          <ul>${answers.map((answer) => `<li><a href="/answers/${escapeHtml(answer.slug)}">${escapeHtml(answer.question)}</a></li>`).join("")}</ul>
          <p><a href="/answers">All answers</a></p>
        </section>`;
}

function renderHubPage(hub, baseUrl) {
  const canonical = guideUrl(baseUrl, hub.slug);
  const linkOwner = hub.linkOwner === true;
  const schemas = [
    { ...buildArticleSchema(baseUrl, hub), datePublished: hub.published, dateModified: hub.modified },
    buildFaqSchema(hub.faqs),
    buildBreadcrumbSchema(baseUrl, [
      { name: "Home", url: `${baseUrl}/` },
      { name: "Guides", url: `${baseUrl}/guides` },
      { name: hub.question, url: canonical },
    ]),
  ];

  const fixed = listAnswersForPillar(hub.slug).length
    ? [HUB_FIXED_SECTIONS[0], { id: "answers", heading: "Answers" }, ...HUB_FIXED_SECTIONS.slice(1)]
    : HUB_FIXED_SECTIONS;
  const toc = [...hub.sections, ...fixed]
    .map((section) => `<li><a href="#${escapeHtml(section.id)}">${escapeHtml(section.heading)}</a></li>`)
    .join("");
  const keyFacts = hub.keyFacts
    .map((fact) => `<li>${escapeHtml(fact.text)} <span class="guide-meta">(${sourceLinks(fact.sources, linkOwner)})</span></li>`)
    .join("");
  const related = hub.related
    .map(getGuide)
    .filter(Boolean)
    .map((item) => `<li><a href="/guides/${escapeHtml(item.slug)}">${escapeHtml(item.question)}</a></li>`)
    .join("");
  const sources = hub.sources
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => `<li>${sourceHtml(source, linkOwner)}</li>`)
    .join("");

  // "The short version" sits right after the opening, before key facts.
  const [first, ...rest] = hub.sections;
  const lead = first && first.id === "short-version" ? [first] : [];
  const remaining = lead.length ? rest : hub.sections;
  const body = `      <p class="guide-crumbs"><a href="/">Home</a> › <a href="/guides">Guides</a></p>
      <article>
        <h1>${escapeHtml(hub.question)}</h1>
        ${renderPageActions(hub.slug)}
        ${hub.answer.map((text, index) => `<p class="${index === 0 ? "guide-answer" : ""}">${escapeHtml(text)}</p>`).join("\n        ")}
        ${hub.disclosure ? `<p class="guide-disclosure">${escapeHtml(hub.disclosure)}</p>` : ""}
        <p class="guide-meta">By ${escapeHtml(hub.byline)} · Last updated <time datetime="${escapeHtml(hub.modified)}">${escapeHtml(hub.modified)}</time></p>
        ${lead.map((section) => renderSection(section, linkOwner)).join("")}
        <aside class="guide-next" aria-label="Key facts">
          <strong>Key facts</strong>
          <ul>${keyFacts}</ul>
        </aside>
        <nav class="guide-section" aria-label="Contents">
          <strong>Contents</strong>
          <ol>${toc}</ol>
        </nav>
        ${remaining.map((section) => renderSection(section, linkOwner)).join("\n        ")}
        <section class="guide-section guide-faq">
          <h2 id="faq">Frequently asked questions</h2>
          ${hub.faqs.map((faq) => `<h3>${escapeHtml(faq.q)}</h3>\n          <p>${escapeHtml(faq.a)}</p>`).join("\n          ")}
        </section>
        ${renderHubAnswers(hub)}
        <section class="guide-section">
          <h2 id="related-guides">Related guides</h2>
          <ul>${related}</ul>
        </section>
        ${renderRelatedArticles(hub.slug)}
        <section class="guide-section guide-sources">
          <h2 id="sources">Sources</h2>
          <ul>${sources}</ul>
        </section>
      </article>`;

  schemas[0] = withCitations(schemas[0], body);
  return renderDocument({
    title: `${hub.title} | ${SITE_NAME}`,
    description: hub.description,
    canonical,
    schemas,
    body,
    currentSlug: hub.slug,
    ogType: "article",
    baseUrl,
    extraHead: `<link rel="alternate" type="text/markdown" href="${escapeHtml(markdownPath(hub.slug))}" />`,
  });
}

function renderGuidePage(slug, metadataBaseUrl = DEFAULT_PUBLIC_BASE_URL, options = {}) {
  const guide = getGuide(slug);
  if (!guide) return null;
  if (guide.hub) return renderHubPage(guide, metadataBaseUrl);
  const baseUrl = metadataBaseUrl;
  const canonical = guideUrl(baseUrl, guide.slug);
  const auctionData = guide.dataSection ? (options.auctionData !== undefined ? options.auctionData : getAuctionDataMeta()) : null;
  const dataKind = guide.dataSection === "opening-bids" ? "opening-bids" : "bid-count";
  const linkOwner = guide.linkOwner === true;

  const schemas = [
    buildArticleSchema(baseUrl, guide),
    buildFaqSchema(guide.faqs),
    buildBreadcrumbSchema(baseUrl, [
      { name: "Home", url: `${baseUrl}/` },
      { name: "Guides", url: `${baseUrl}/guides` },
      { name: guide.question, url: canonical },
    ]),
  ];

  const related = guide.related
    .map(getGuide)
    .filter(Boolean)
    .map((item) => `<li><a href="/guides/${escapeHtml(item.slug)}">${escapeHtml(item.question)}</a></li>`)
    .join("");

  const sources = guide.sources
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => `<li>${sourceHtml(source, linkOwner)}</li>`)
    .join("");

  const body = `      <p class="guide-crumbs"><a href="/">Home</a> › <a href="/guides">Guides</a></p>
      <article>
        <h1>${escapeHtml(guide.question)}</h1>
        ${renderPageActions(guide.slug)}
        ${guide.answer.map((text, index) => {
          const evidence = guide.answerEvidence?.[index];
          return `<p class="${index === 0 ? "guide-answer" : ""}">${escapeHtml(text)}</p>` +
            (evidence ? renderSectionSources(evidence, linkOwner) : "");
        }).join("\n        ")}
        ${guide.answerEvidence ? `<nav aria-label="Backorder guide sections"><a href="#cost">Backorder fees</a> · <a href="#redemption-pending-delete">Expiration and deletion timeline</a></nav>` : ""}
        ${guide.disclosure ? `<p class="guide-disclosure">${escapeHtml(guide.disclosure)}</p>` : ""}
        <p class="guide-meta">Updated ${escapeHtml(guide.modified || MODIFIED)}.</p>
        ${guide.sections.map((section) => renderSection(section, linkOwner)).join("\n        ")}
        ${auctionData?.stats ? renderSnapshotSection(auctionData, dataKind) : ""}
        <section class="guide-section">
          <h2>Decision checklist</h2>
          ${renderList(guide.checklist)}
        </section>
        <section class="guide-section">
          <h2>When not to do it</h2>
          ${renderList(guide.whenNot)}
        </section>
        <section class="guide-section">
          <h2>Common mistakes</h2>
          ${renderList(guide.mistakes)}
        </section>
        <section class="guide-section">
          <h2>Next step</h2>
          <p class="guide-next">${escapeHtml(guide.nextStep)}</p>
        </section>
        <section class="guide-section guide-faq">
          <h2>Frequently asked questions</h2>
          ${guide.faqs.map((faq) => `<h3>${escapeHtml(faq.q)}</h3>\n          <p>${escapeHtml(faq.a)}</p>`).join("\n          ")}
        </section>
        <section class="guide-section">
          <h2>Related guides</h2>
          <ul>${related}</ul>
        </section>
        ${renderRelatedArticles(guide.slug)}
        <section class="guide-section guide-sources">
          <h2>Sources</h2>
          <ul>${sources}</ul>
        </section>
      </article>`;

  schemas[0] = withCitations(schemas[0], body);
  return renderDocument({
    title: `${guide.title} | ${SITE_NAME}`,
    description: guide.description,
    canonical,
    schemas,
    body,
    currentSlug: guide.slug,
    ogType: "article",
    baseUrl,
    extraHead: `<link rel="alternate" type="text/markdown" href="${escapeHtml(markdownPath(guide.slug))}" />`,
  });
}

function renderGuidesIndexPage(metadataBaseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const baseUrl = metadataBaseUrl;
  const canonical = `${baseUrl}/guides`;
  const schemas = [
    {
      "@type": "CollectionPage",
      "@id": `${canonical}#collection`,
      name: GUIDES_INDEX_TITLE,
      description: GUIDES_INDEX_DESCRIPTION,
      url: canonical,
      isPartOf: { "@id": websiteId(baseUrl) },
      publisher: { "@id": orgId(baseUrl) },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: [...HUBS, ...GUIDES].map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: guideUrl(baseUrl, guide.slug),
          item: { "@id": articleId(baseUrl, guide.slug), "@type": "Article", headline: guide.question, url: guideUrl(baseUrl, guide.slug) },
        })),
      },
    },
    buildBreadcrumbSchema(baseUrl, [
      { name: "Home", url: `${baseUrl}/` },
      { name: "Guides", url: canonical },
    ]),
  ];

  const items = [...HUBS, ...GUIDES].map(
    (guide) => `<li><a href="/guides/${escapeHtml(guide.slug)}"><strong>${escapeHtml(guide.question)}</strong></a><br />${escapeHtml(guide.answer[0])}</li>`
  ).join("\n          ");

  const body = `      <p class="guide-crumbs"><a href="/">Home</a> › Guides</p>
      <h1>Expired domain auction guides</h1>
      <p class="guide-answer">Short decision guides for buying expired domains: how registrar auctions and backorders work, what to check before you bid, how to set a maximum bid, and when a brand-new domain is the better choice. Each guide answers one question directly, then gives a checklist, the cases where you should not do it, and a concrete next step.</p>
      <section class="guide-section">
        <ul class="guide-list">
          ${items}
        </ul>
      </section>`;

  return renderDocument({
    title: `${GUIDES_INDEX_TITLE} | ${SITE_NAME}`,
    description: GUIDES_INDEX_DESCRIPTION,
    canonical,
    schemas,
    body,
    currentSlug: null,
    ogType: "website",
    baseUrl,
  });
}

// Returns { type: "index" }, { type: "guide", slug } or { type: "markdown", slug }
// for guide routes, else null.
function resolveGuideRoute(pathname) {
  const clean = String(pathname || "").replace(/\/+$/, "");
  if (clean === "/guides") return { type: "index" };
  const md = clean.match(/^\/guides\/([a-z0-9-]+)\.md$/);
  if (md && getGuide(md[1])) return { type: "markdown", slug: md[1] };
  const match = clean.match(/^\/guides\/([a-z0-9-]+)$/);
  if (match && getGuide(match[1])) return { type: "guide", slug: match[1] };
  return null;
}

module.exports = {
  renderGuideMarkdown,
  renderSnapshotSection,
  renderGuidePage,
  renderGuidesIndexPage,
  resolveGuideRoute,
};
