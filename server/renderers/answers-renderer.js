// /answers: one server-rendered page per question (server/answers/answers-content.js),
// its Markdown copy at /answers/<slug>.md, and the /answers index grouped by pillar guide.
const { DEFAULT_PUBLIC_BASE_URL } = require("../public-url");
const { blankFiller } = require("../blank-cell");
const { SITE_NAME, orgId, websiteId } = require("../site-identity");
const { renderPageDocument } = require("./site-layout");
const { getGuide } = require("../guides/guide-content");
const { SOURCES } = require("../answers/evidence");
const { getAnswer, listAnswers } = require("../answers/answers-content");
const { isOwnerUrl } = require("../blog/store");
const { citationNodes, mentionNodes } = require("../schema-mentions");
const { TAG_STYLES } = require("../tags/backorder-service-tags");

const INDEX_TITLE = "Answers: Expired Domains, Backorders and Domain Recovery";
const INDEX_DESCRIPTION =
  "Short, sourced answers to questions about expired domains, restore fees, backorders, auctions, hijacked domains and stuck transfers, each checked against official pages.";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function answerUrl(baseUrl, slug) {
  return `${baseUrl}/answers/${slug}`;
}

function markdownPath(slug) {
  return `/answers/${slug}.md`;
}

/** The latest date any source used by the page was checked. */
function checkedDate(answer) {
  return pageSourceKeys(answer)
    .map((key) => SOURCES[key].checked)
    .sort()
    .at(-1);
}

/** Every source key the page cites: table rows first, then the facts it read. */
function pageSourceKeys(answer) {
  const { getFact } = require("../answers/evidence");
  const keys = [...answer.table.rows.flatMap((row) => row.sources), ...answer.usedFacts.map((id) => getFact(id).source)];
  return [...new Set(keys)];
}

/** Owner pages (namesilo.com, catch.club) are links only on pages flagged linkOwner. */
function sourceHtml(key, linkOwner) {
  const source = SOURCES[key];
  if (!linkOwner && isOwnerUrl(source.url)) return escapeHtml(source.label);
  return `<a href="${escapeHtml(source.url)}" rel="nofollow noopener">${escapeHtml(source.label)}</a>`;
}

function sourceMd(key, linkOwner) {
  const source = SOURCES[key];
  return !linkOwner && isOwnerUrl(source.url) ? source.label : `[${source.label}](${source.url})`;
}

function rowChecked(row) {
  return row.sources.map((key) => SOURCES[key].checked).sort().at(-1);
}

function pillarOf(answer) {
  return getGuide(answer.pillar);
}

function relatedAnswers(answer) {
  return answer.related.map(getAnswer).filter(Boolean);
}

const PAGE_STYLES = `
      .guide-main { max-width: 860px; margin: 0 auto; padding: 24px 20px 48px; font: 16px/1.65 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .guide-crumbs { font-size: 13px; color: #6b7280; margin: 0 0 12px; }
      .guide-crumbs a, .guide-main a { color: #0044ff; }
      .guide-main h1 { margin: 0 0 16px; font-size: 2rem; line-height: 1.2; }
      .guide-answer { font-size: 1.08rem; color: #1f2937; }
      .guide-meta { font-size: 13px; color: #6b7280; }
      .guide-section { margin: 32px 0; }
      .guide-section h2 { margin: 0 0 12px; font-size: 1.35rem; }
      .guide-main table { border-collapse: collapse; width: 100%; background: #fff; font-size: 14px; table-layout: auto; }
      .guide-main caption { text-align: left; font-size: 13px; color: #4b5563; padding: 0 0 8px; }
      .guide-main th, .guide-main td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
      .guide-main th { background: #f3f4f6; }
      .guide-main td.answer-source { font-size: 12px; color: #4b5563; }
      .guide-next { background: #fff; border: 1px solid #e5e7eb; border-left: 4px solid #0044ff; border-radius: 8px; padding: 12px 16px; }
      .guide-faq h3 { font-size: 1.05rem; margin: 18px 0 4px; }
      .guide-list { list-style: none; padding: 0; }
      .guide-list li { margin: 0 0 16px; }
      .guide-sources { font-size: 14px; }
      .guide-actions { display: flex; gap: 12px; align-items: center; font-size: 13px; margin: 0 0 16px; }
      .guide-actions button { font: inherit; padding: 4px 10px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; cursor: pointer; }
      .guide-disclosure { font-size: 14px; color: #374151; border-left: 3px solid #d1d5db; padding-left: 12px; }
      .answer-crosslink { font-size: 15px; }${TAG_STYLES}`;

const COPY_PAGE_SCRIPT = `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy-md]");if(!b)return;var u=b.getAttribute("data-copy-md");fetch(u).then(function(r){return r.text()}).then(function(t){return navigator.clipboard.writeText(t)}).then(function(){b.textContent="Copied"},function(){window.location.href=u})});</script>`;

function disclosureText(answer) {
  const namesSilo = /NameSilo|catch\.club/.test(JSON.stringify(answer.table.rows));
  return `Disclosure: ${SITE_NAME} is run by NameSilo, which also runs NameSilo's expired-domain auctions and the catch.club backorder service.${
    namesSilo ? " NameSilo appears in this answer under the same rules as every other provider, including blank cells where no source states a value." : ""
  } Rows are alphabetical and nothing is ranked.`;
}

function howCheckedText(answer) {
  const captured = pageSourceKeys(answer).filter((key) => SOURCES[key].capture);
  const captureNote = captured.length
    ? ` ${captured.map((key) => SOURCES[key].label.split(":")[0]).filter((name, index, list) => list.indexOf(name) === index).join(", ")} ${captured.length === 1 ? "was" : "were"} read from a saved capture of a normal browser page load, on the date shown.`
    : "";
  return `Every value comes from the provider's, registry's or ICANN's own page, fetched with curl on or before ${checkedDate(answer)}.${captureNote} Pages that answered with a bot challenge or HTTP 403 were not bypassed, and a value no page states is left blank rather than guessed.`;
}

/** The in-cell badge (new-sites/TAGS-SPEC.md rule 3); warning tags are styled apart from positive ones. */
function badgeHtml(tag) {
  return `<span class="tag tag-${escapeHtml(tag.kind)}" data-tag="${escapeHtml(tag.slug)}">${escapeHtml(tag.label)}</span>`;
}

function badgeMd(tag) {
  return `(${tag.kind === "warning" ? "warning" : "tag"}: ${tag.label})`;
}

function cellTag(row, index) {
  return (row.tags || []).find((tag) => tag.col === index) || null;
}

/** Tag sentences under the table, the cross-site table pointer, and the tag rules (HTML). */
function renderTableNotesHtml(answer) {
  const parts = [];
  if (answer.tagNotes && answer.tagNotes.length) parts.push(`<ul class="tag-summary">${answer.tagNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>`);
  if (answer.crossLink) parts.push(`<p class="answer-crosslink">${escapeHtml(answer.crossLink.text)} <a href="${escapeHtml(answer.crossLink.href)}">${escapeHtml(answer.crossLink.anchor)}</a>.</p>`);
  return parts.join("\n          ");
}

function tagRulesHtml(answer) {
  if (!answer.tagRules || !answer.tagRules.length) return "";
  return `<h3 id="how-tags-are-assigned">How tags are assigned</h3>
          <ul>${answer.tagRules.map((rule) => `<li>${escapeHtml(rule)}</li>`).join("")}<li>${escapeHtml("At most one tag per cell. If the data changes, the tags move.")}</li></ul>`;
}

function renderTableHtml(answer, linkOwner) {
  const { table } = answer;
  const head = [...table.columns, "Source, checked"].map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("");
  const rows = table.rows
    .map((row) => {
      const [name, ...cells] = row.cells;
      const source = `${row.sources.map((key) => sourceHtml(key, linkOwner)).join("; ")} (checked ${escapeHtml(rowChecked(row))})`;
      const tagsAttr = row.tags && row.tags.length ? ` data-tags="${escapeHtml(row.tags.map((tag) => tag.slug).join(" "))}"` : "";
      return `<tr${tagsAttr}><th scope="row">${escapeHtml(name)}</th>${cells
        .map((cell, index) => {
          const tag = cellTag(row, index + 1);
          return `<td>${escapeHtml(blankFiller(cell))}${tag ? ` ${badgeHtml(tag)}` : ""}</td>`;
        })
        .join("")}<td class="answer-source">${source}</td></tr>`;
    })
    .join("");
  return `<table><caption>${escapeHtml(table.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function buildBreadcrumb(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url })),
  };
}

function htmlLinks(html) {
  return [...html.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]*)<\/a>/g)].map((match) => ({
    url: match[1].replace(/&amp;/g, "&"),
    name: match[2].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
  }));
}

function htmlText(html) {
  return html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'");
}

function renderDocument({ title, description, canonical, schemas, body, baseUrl, ogType, extraHead = "" }) {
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
    body: `    <main class="guide-main">
${body}
    </main>`,
    currentPath: "/answers",
    bodyClass: "snatch-app answers-page",
  });
}

function renderAnswerPage(slug, baseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const answer = getAnswer(slug);
  if (!answer) return null;
  const linkOwner = answer.linkOwner === true;
  const canonical = answerUrl(baseUrl, slug);
  const pillar = pillarOf(answer);
  const pillarLink = `<a href="/guides/${escapeHtml(pillar.slug)}">${escapeHtml(pillar.question)}</a>`;
  const md = escapeHtml(markdownPath(slug));
  const sources = pageSourceKeys(answer).map((key) => `<li>${sourceHtml(key, linkOwner)} (checked ${escapeHtml(SOURCES[key].checked)})</li>`).join("");
  const related = relatedAnswers(answer)
    .map((item) => `<li><a href="/answers/${escapeHtml(item.slug)}">${escapeHtml(item.question)}</a></li>`)
    .join("");

  const body = `      <p class="guide-crumbs"><a href="/">Home</a> › <a href="/answers">Answers</a></p>
      <article>
        <h1>${escapeHtml(answer.question)}</h1>
        <p class="guide-actions"><button type="button" data-copy-md="${md}">Copy page</button> <a href="${md}" type="text/markdown">View as Markdown</a></p>
        ${COPY_PAGE_SCRIPT}
        <p class="guide-answer">${escapeHtml(answer.answer)}</p>
        <p class="guide-next">Full comparison: ${pillarLink}</p>
        <p class="guide-disclosure">${escapeHtml(disclosureText(answer))}</p>
        <p class="guide-meta">By ${escapeHtml(SITE_NAME)} · Checked <time datetime="${escapeHtml(checkedDate(answer))}">${escapeHtml(checkedDate(answer))}</time> · Last updated <time datetime="${escapeHtml(answer.modified)}">${escapeHtml(answer.modified)}</time></p>
        <section class="guide-section">
          <h2 id="evidence">The evidence</h2>
          ${renderTableHtml(answer, linkOwner)}
          ${renderTableNotesHtml(answer)}
        </section>
        <section class="guide-section guide-sources">
          <h2 id="how-this-was-checked">How this was checked</h2>
          <p>${escapeHtml(howCheckedText(answer))}</p>
          <ul>${sources}</ul>
          ${tagRulesHtml(answer)}
        </section>
        <section class="guide-section guide-faq">
          <h2 id="faq">Frequently asked questions</h2>
          ${answer.faqs.map((faq) => `<h3>${escapeHtml(faq.q)}</h3>\n          <p>${escapeHtml(faq.a)}</p>`).join("\n          ")}
        </section>
        <section class="guide-section">
          <h2 id="related-answers">Related answers</h2>
          <ul>${related}</ul>
          <p><a href="/answers">All answers</a></p>
        </section>
        <p class="guide-next">Full comparison: ${pillarLink}</p>
      </article>`;

  const article = {
    "@type": "Article",
    "@id": `${canonical}#article`,
    headline: answer.question,
    description: answer.description,
    url: canonical,
    image: `${baseUrl}/assets/domain-og-default.png`,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical, isPartOf: { "@id": websiteId(baseUrl) } },
    isPartOf: { "@id": `${baseUrl}/answers#collection` },
    datePublished: answer.published,
    dateModified: answer.modified,
    author: { "@id": orgId(baseUrl) },
    publisher: { "@id": orgId(baseUrl) },
    inLanguage: "en",
    citation: citationNodes(htmlLinks(body)),
    mentions: mentionNodes(htmlText(body)),
  };
  const schemas = [
    article,
    { "@type": "FAQPage", mainEntity: answer.faqs.map((faq) => ({ "@type": "Question", name: faq.q, acceptedAnswer: { "@type": "Answer", text: faq.a } })) },
    buildBreadcrumb([
      { name: "Home", url: `${baseUrl}/` },
      { name: "Answers", url: `${baseUrl}/answers` },
      { name: answer.question, url: canonical },
    ]),
  ];
  return renderDocument({
    title: `${answer.title} | ${SITE_NAME}`,
    description: answer.description,
    canonical,
    schemas,
    body,
    baseUrl,
    ogType: "article",
    extraHead: `<link rel="alternate" type="text/markdown" href="${md}" />`,
  });
}

function mdCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
}

function renderAnswerMarkdown(slug, baseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const answer = getAnswer(slug);
  if (!answer) return null;
  const linkOwner = answer.linkOwner === true;
  const pillar = pillarOf(answer);
  const pillarMd = `Full comparison: [${pillar.question}](${baseUrl}/guides/${pillar.slug})`;
  const { table } = answer;
  const columns = [...table.columns, "Source, checked"];
  const rows = table.rows.map((row) => [...row.cells.map((cell, index) => {
    const tag = cellTag(row, index);
    return `${blankFiller(cell)}${tag ? ` ${badgeMd(tag)}` : ""}`;
  }), `${row.sources.map((key) => sourceMd(key, linkOwner)).join("; ")} (checked ${rowChecked(row)})`]);
  const out = [
    `# ${answer.question}`,
    `_By ${SITE_NAME} · Checked ${checkedDate(answer)} · Last updated ${answer.modified} · ${answerUrl(baseUrl, slug)}_`,
    answer.answer,
    pillarMd,
    `> ${disclosureText(answer)}`,
    `## The evidence\n\n_${table.caption}_\n\n${[
      `| ${columns.map(mdCell).join(" | ")} |`,
      `| ${columns.map(() => "---").join(" | ")} |`,
      ...rows.map((row) => `| ${row.map(mdCell).join(" | ")} |`),
    ].join("\n")}${answer.tagNotes && answer.tagNotes.length ? `\n\n${answer.tagNotes.map((note) => `- ${note}`).join("\n")}` : ""}${answer.crossLink ? `\n\n${answer.crossLink.text} [${answer.crossLink.anchor}](${answer.crossLink.href}).` : ""}`,
    `## How this was checked\n\n${howCheckedText(answer)}\n\n${pageSourceKeys(answer).map((key) => `- ${sourceMd(key, linkOwner)} (checked ${SOURCES[key].checked})`).join("\n")}${answer.tagRules && answer.tagRules.length ? `\n\n### How tags are assigned\n\n${[...answer.tagRules, "At most one tag per cell. If the data changes, the tags move."].map((rule) => `- ${rule}`).join("\n")}` : ""}`,
    `## Frequently asked questions\n\n${answer.faqs.map((faq) => `### ${faq.q}\n\n${faq.a}`).join("\n\n")}`,
    `## Related answers\n\n${relatedAnswers(answer).map((item) => `- [${item.question}](${answerUrl(baseUrl, item.slug)})`).join("\n")}`,
    pillarMd,
  ];
  return `${out.join("\n\n")}\n`;
}

/** Answers grouped by their pillar guide, in pillar order of first appearance. */
function groupByPillar() {
  const groups = new Map();
  for (const answer of listAnswers()) {
    if (!groups.has(answer.pillar)) groups.set(answer.pillar, []);
    groups.get(answer.pillar).push(answer);
  }
  return [...groups.entries()].map(([pillar, answers]) => ({ pillar: getGuide(pillar), answers }));
}

function renderAnswersIndexPage(baseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const canonical = `${baseUrl}/answers`;
  const answers = listAnswers();
  const groups = groupByPillar()
    .map(
      ({ pillar, answers: items }) => `<section class="guide-section">
        <h2 id="${escapeHtml(pillar.slug)}"><a href="/guides/${escapeHtml(pillar.slug)}">${escapeHtml(pillar.question)}</a></h2>
        <ul class="guide-list">
          ${items.map((item) => `<li><a href="/answers/${escapeHtml(item.slug)}"><strong>${escapeHtml(item.question)}</strong></a><br />${escapeHtml(item.answer)}</li>`).join("\n          ")}
        </ul>
      </section>`
    )
    .join("\n      ");
  const body = `      <p class="guide-crumbs"><a href="/">Home</a> › Answers</p>
      <h1>Answers about expired domains, backorders and domain recovery</h1>
      <p class="guide-answer">Each answer takes one question people ask about expired, deleted, hijacked or stuck domains and answers it from official pages: ICANN policies, registry pages and each registrar's or service's own price and help pages, with the date each was checked. A value no page states is left blank.</p>
      ${groups}`;
  const schemas = [
    {
      "@type": "CollectionPage",
      "@id": `${canonical}#collection`,
      name: INDEX_TITLE,
      description: INDEX_DESCRIPTION,
      url: canonical,
      isPartOf: { "@id": websiteId(baseUrl) },
      publisher: { "@id": orgId(baseUrl) },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: answers.map((answer, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: answerUrl(baseUrl, answer.slug),
          item: { "@id": `${answerUrl(baseUrl, answer.slug)}#article`, "@type": "Article", headline: answer.question, url: answerUrl(baseUrl, answer.slug) },
        })),
      },
    },
    buildBreadcrumb([
      { name: "Home", url: `${baseUrl}/` },
      { name: "Answers", url: canonical },
    ]),
  ];
  return renderDocument({ title: `${INDEX_TITLE} | ${SITE_NAME}`, description: INDEX_DESCRIPTION, canonical, schemas, body, baseUrl, ogType: "website" });
}

/** { type: "index" } | { type: "answer", slug } | { type: "markdown", slug } | null */
function resolveAnswerRoute(pathname) {
  const clean = String(pathname || "").replace(/\/+$/, "");
  if (clean === "/answers") return { type: "index" };
  const md = clean.match(/^\/answers\/([a-z0-9-]+)\.md$/);
  if (md && getAnswer(md[1])) return { type: "markdown", slug: md[1] };
  const match = clean.match(/^\/answers\/([a-z0-9-]+)$/);
  if (match && getAnswer(match[1])) return { type: "answer", slug: match[1] };
  return null;
}

module.exports = {
  renderAnswerPage,
  renderAnswerMarkdown,
  renderAnswersIndexPage,
  resolveAnswerRoute,
  pageSourceKeys,
  checkedDate,
};
