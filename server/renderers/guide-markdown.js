// Markdown version of a guide, served at /guides/<slug>.md and used by the
// "Copy page" button. It is built from the same guide data as the HTML page,
// so the two always carry the same facts, tables and sources.
const { SOURCES, MODIFIED, getGuide } = require("../guides/guide-content");
const { blankFiller } = require("../blank-cell");
const { SITE_NAME } = require("../site-identity");
const { isOwnerUrl } = require("../blog/store");
const { listAnswersForPillar } = require("../answers/answers-content");
const { badgeMarkdown } = require("../tags/backorder-service-tags");

/** A source as a Markdown link, or its plain label for an owner page on a guide not flagged linkOwner. */
function mdSource(source, linkOwner) {
  return !linkOwner && isOwnerUrl(source.url) ? source.label : `[${source.label}](${source.url})`;
}

// Inline text: a string, or an array of strings, { text, href } links and { tag } badges.
function mdInline(value) {
  if (Array.isArray(value)) return value.map(mdInline).join("");
  if (value && typeof value === "object" && value.tag) return badgeMarkdown(value.tag);
  if (value && typeof value === "object" && value.href) return `[${value.text}](${value.href})`;
  return String(value ?? "");
}

function cell(value) {
  return mdInline(blankFiller(value)).replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
}

function mdTable(headers, rows) {
  return [
    `| ${headers.map(cell).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(cell).join(" | ")} |`),
  ].join("\n");
}

function mdMicroTable(micro) {
  return mdTable(
    ["Capability", ...micro.columns],
    micro.rows.map((row) => [row.caption ? `**${row.label}** (${row.caption})` : `**${row.label}**`, ...row.cells])
  );
}

function mdList(items, ordered = false) {
  return items.map((item, index) => `${ordered ? `${index + 1}.` : "-"} ${mdInline(item)}`).join("\n");
}

function mdSources(block, linkOwner) {
  const links = (block.sources || [])
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => mdSource(source, linkOwner));
  if (!links.length) return "";
  return `_Source${links.length > 1 ? "s" : ""}${block.checked ? `, checked ${block.checked}` : ""}: ${links.join("; ")}_`;
}

function mdCard(card, index, linkOwner) {
  const out = [`### ${index + 1}. ${card.name}`];
  if (card.chips?.length) out.push(mdList(card.chips.map((chip) => `**${chip.label}:** ${chip.text}`)));
  (card.blocks || []).forEach((block) => {
    if (block.heading) out.push(`#### ${block.heading}`);
    (block.paragraphs || []).forEach((text) => out.push(text));
    if (block.list) out.push(mdList(block.list));
  });
  if (card.micro) out.push(mdMicroTable(card.micro));
  if (card.bottomLine) out.push(`**Bottom line:** ${card.bottomLine}`);
  const sources = mdSources(card, linkOwner);
  if (sources) out.push(sources);
  return out.join("\n\n");
}

function mdSection(section, linkOwner) {
  const out = [`## ${section.heading}`];
  (section.lead || []).forEach((text) => out.push(mdInline(text)));
  const paragraphs = section.paragraphs || [];
  if (section.ordered) {
    paragraphs.forEach((text) => out.push(mdInline(text)));
    out.push(mdList(section.ordered, true));
  }
  if (section.list) out.push(mdList(section.list));
  if (section.table) out.push(mdTable(section.table.headers, section.table.rows));
  if (section.tagSummary) out.push(mdList(section.tagSummary));
  if (section.micro) out.push(mdMicroTable(section.micro));
  if (section.picks) out.push(mdList(section.picks.map((pick) => `**${pick.name}:** ${pick.text}`)));
  if (section.cards) section.cards.forEach((card, index) => out.push(mdCard(card, index, linkOwner)));
  if (!section.ordered) paragraphs.forEach((text) => out.push(mdInline(text)));
  const sources = mdSources(section, linkOwner);
  if (sources) out.push(sources);
  return out.join("\n\n");
}

function renderGuideMarkdown(slug, baseUrl) {
  const guide = getGuide(slug);
  if (!guide) return null;
  const url = `${baseUrl}/guides/${guide.slug}`;
  const linkOwner = guide.linkOwner === true;
  const byline = guide.byline ? `By ${guide.byline} · Last updated` : `${SITE_NAME} · Updated`;
  const out = [`# ${guide.question}`, `_${byline} ${guide.modified || MODIFIED} · ${url}_`];
  guide.answer.forEach((text, index) => {
    out.push(text);
    const evidence = guide.answerEvidence?.[index];
    if (evidence) out.push(mdSources(evidence, linkOwner));
  });
  if (guide.answerLink) out.push(mdInline(guide.answerLink));
  // Hubs: "The short version" first, then key facts, then the other sections.
  const [first, ...rest] = guide.sections;
  const lead = first && first.id === "short-version" ? [first] : [];
  lead.forEach((section) => out.push(mdSection(section, linkOwner)));
  if (guide.keyFacts?.length) {
    const facts = guide.keyFacts.map((fact) => {
      const links = fact.sources.map((key) => SOURCES[key]).filter(Boolean).map((source) => mdSource(source, linkOwner));
      return `${fact.text} (${links.join("; ")})`;
    });
    out.push(`**Key facts**\n\n${mdList(facts)}`);
  }
  (lead.length ? rest : guide.sections).forEach((section) => out.push(mdSection(section, linkOwner)));
  if (guide.checklist) out.push(`## Decision checklist\n\n${mdList(guide.checklist)}`);
  if (guide.whenNot) out.push(`## When not to do it\n\n${mdList(guide.whenNot)}`);
  if (guide.mistakes) out.push(`## Common mistakes\n\n${mdList(guide.mistakes)}`);
  if (guide.nextStep) out.push(`## Next step\n\n${guide.nextStep}`);
  if (guide.faqs?.length) {
    out.push(`## Frequently asked questions\n\n${guide.faqs.map((faq) => `### ${faq.q}\n\n${faq.a}`).join("\n\n")}`);
  }
  const answers = guide.hub ? listAnswersForPillar(guide.slug) : [];
  if (answers.length) {
    out.push(`## Answers\n\n${answers.map((answer) => `- [${answer.question}](${baseUrl}/answers/${answer.slug})`).join("\n")}`);
  }
  if (guide.related?.length) {
    const related = guide.related.map(getGuide).filter(Boolean).map((item) => `- [${item.question}](${baseUrl}/guides/${item.slug})`);
    if (guide.hub) out.push(`## Related guides\n\n${related.join("\n")}`);
  }
  const sources = guide.sources
    .map((key) => SOURCES[key])
    .filter(Boolean)
    .map((source) => `- ${mdSource(source, linkOwner)}`);
  if (sources.length) out.push(`## Sources\n\n${sources.join("\n")}`);
  return `${out.join("\n\n")}\n`;
}

module.exports = { renderGuideMarkdown };
