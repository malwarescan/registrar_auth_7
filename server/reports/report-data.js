// The data behind one PDF report, read from the same rendered post the article uses
// (server/blog/posts.js renderPost). Every finding, method paragraph, table and chart value is
// taken from the post's own text, tables or dataset; lookups that miss throw, so a post edit that
// removes a sentence or table breaks the build instead of shipping a stale report.
const { DEFAULT_PUBLIC_BASE_URL } = require("../public-url");
const { SITE_NAME } = require("../site-identity");
const { listPublishedPosts, renderPost } = require("../blog/posts");
const { plainText, disclosureFor, bodyTexts } = require("../renderers/blog-renderer");
const { mentionNodes } = require("../schema-mentions");
const { CATCH_RATES } = require("../blog/store");
const { REPORT_CONFIG, reportPath } = require("./report-config");

/** Sentence split that keeps inline links and cites whole: breaks after "." or ";" before a capital or "(". */
function splitSentences(text) {
  return String(text).split(/(?<=[.;](?:\*\*)?)\s+(?=[A-Z0-9(*[])/);
}

// "([anchor](url), checked 2026-12-03)" or, for unlinked owner pages, "(anchor, checked 2026-12-03)".
const CITE = /\((?:\[[^\]]+\]\([^)\s]+\)|[^()[\]]+?), checked \d{4}-\d{2}-\d{2}\)/g;
const citesIn = (text) => String(text).match(CITE) || [];

/** Text fields that hold prose: paragraphs, list items and FAQ answers. */
function proseTexts(post) {
  return post.blocks.flatMap((block) => {
    if (block.type === "p") return [block.text];
    if (block.type === "list") return block.items;
    if (block.type === "faq") return block.items.map((item) => item.answer);
    return [];
  });
}

/**
 * A finding: the post sentence that starts with `prefix`, with its own inline sources, or, when the
 * sentence carries none, the sources cited in the same paragraph or list item.
 */
function findFinding(post, prefix) {
  for (const text of proseTexts(post)) {
    for (const sentence of splitSentences(text)) {
      if (!plainText(sentence).startsWith(prefix)) continue;
      const own = citesIn(sentence);
      const cites = own.length ? [] : [...new Set(citesIn(text))];
      if (!own.length && !cites.length) throw new Error(`${post.slug}: finding "${prefix}" has no source in its sentence or paragraph`);
      return { text: sentence, addedCites: cites };
    }
  }
  throw new Error(`${post.slug}: no sentence starts with "${prefix}"`);
}

/** A method paragraph: the post paragraph or list item that starts with `prefix`. */
function findParagraph(post, prefix) {
  const found = proseTexts(post).find((text) => plainText(text).startsWith(prefix));
  if (!found) throw new Error(`${post.slug}: no paragraph starts with "${prefix}"`);
  return found;
}

/** Blocks between the h2 with this id and the next h2. */
function section(post, id) {
  const start = post.blocks.findIndex((block) => block.type === "h2" && block.id === id);
  if (start < 0) return null;
  const rest = post.blocks.slice(start + 1);
  const end = rest.findIndex((block) => block.type === "h2");
  return { heading: post.blocks[start].text, blocks: end < 0 ? rest : rest.slice(0, end) };
}

const firstNumber = /-?\d[\d,]*(?:\.\d+)?/;
function parseValue(cell, pattern) {
  const text = plainText(cell);
  const match = pattern ? text.match(pattern) : text.match(firstNumber);
  if (!match) return null;
  const value = Number((match[1] ?? match[0]).replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

/** Chart data from a post table (values as printed in its cells) or from the post's dataset. */
function buildChart(post, spec, tables) {
  const source = post.sources.find((item) => item.key === spec.sourceKey);
  if (!source) throw new Error(`${post.slug}: chart "${spec.title}" names source ${spec.sourceKey}, which the post does not cite`);
  if (spec.values) {
    const { category, rows } = spec.values();
    const lead = plainText(post.lead.join(" "));
    for (const row of rows) if (!lead.includes(row.text)) throw new Error(`${post.slug}: chart value ${row.text} is not in the lead`);
    return {
      title: spec.title,
      axis: spec.axis,
      unit: spec.unit || "",
      category,
      series: [spec.axis],
      rows: rows.map((row) => ({ label: row.label, values: [{ value: row.value, text: row.text }] })),
      source,
      tableNumber: null,
      skipped: [],
    };
  }
  const tableIndex = tables.findIndex((table) => plainText(table.caption).startsWith(spec.table));
  if (tableIndex < 0) throw new Error(`${post.slug}: chart "${spec.title}" names a table that is not in the post: ${spec.table}`);
  const table = tables[tableIndex];
  const labelCol = spec.labelCol ?? 0;
  const rows = [];
  const skipped = [];
  for (const row of table.rows) {
    const values = spec.series.map((series) => ({ value: parseValue(row[series.col], series.pattern), text: plainText(row[series.col]) }));
    const label = plainText(row[labelCol]);
    if (values.some((item) => item.value === null)) {
      skipped.push(label);
      continue;
    }
    if (spec.valueLabel) values[0].text = spec.valueLabel(row.map(plainText), table.columns);
    rows.push({ label, values });
  }
  if (!rows.length) throw new Error(`${post.slug}: chart "${spec.title}" has no numeric rows`);
  return {
    title: spec.title,
    axis: spec.axis,
    unit: spec.unit || "",
    category: table.columns[labelCol],
    series: spec.series.map((series) => series.name || table.columns[series.col]),
    rows,
    source,
    tableNumber: tableIndex + 1,
    skipped,
  };
}

/** JSON and CSV files the post links to under /blog/data/ (its dataset files first). */
function datasetLinks(post, baseUrl) {
  const paths = [
    ...(post.dataset ? post.dataset.files.map((file) => file.path) : []),
    ...post.sources.map((source) => source.url).filter((url) => /^\/blog\/data\/.+\.(json|csv)$/.test(url)),
  ];
  return [...new Set(paths)].map((path) => `${baseUrl}${path}`);
}

/** First sentence of the lead, as plain text (the PDF Subject). */
function leadFirstSentence(post) {
  return plainText(post.lead[0]).split(/(?<=\.)\s+(?=[A-Z])/)[0];
}

/** The post's topics: the organizations its Article JSON-LD lists as mentions. */
function topics(post) {
  return mentionNodes(bodyTexts(post).map(plainText).join("\n")).map((node) => node.name).filter(Boolean);
}

function buildReport(slug, baseUrl = DEFAULT_PUBLIC_BASE_URL) {
  const raw = listPublishedPosts().find((item) => item.slug === slug);
  if (!raw) throw new Error(`No approved post ${slug}`);
  const post = renderPost(raw);
  const config = REPORT_CONFIG[slug];
  if (!config) throw new Error(`No report config for ${slug}`);
  const tables = post.blocks.filter((block) => block.type === "table");
  const limits = section(post, "what-would-change-this-answer");
  // The dataset file's own method and sample-frame text, when the post publishes that dataset.
  const dataset = post.dataset && post.dataset.name === CATCH_RATES.title ? CATCH_RATES : null;
  return {
    slug,
    siteName: SITE_NAME,
    baseUrl,
    title: post.title,
    lead: post.lead,
    leadFirstSentence: leadFirstSentence(post),
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    articleUrl: `${baseUrl}${post.path}`,
    pdfUrl: `${baseUrl}${reportPath(slug)}`,
    keywords: topics(post),
    findings: config.findings.map((prefix) => findFinding(post, prefix)),
    charts: (config.charts || []).map((spec) => buildChart(post, spec, tables)),
    tables,
    method: (config.method || []).map((prefix) => findParagraph(post, prefix)),
    datasetMethod: dataset ? { method: dataset.method, sampleFrame: dataset.sampleFrame } : null,
    limits,
    sources: post.sources,
    datasetLinks: datasetLinks(post, baseUrl),
    disclosure: disclosureFor(post),
  };
}

/** Slugs that get a report: approved posts only. */
function reportSlugs() {
  return listPublishedPosts().map((post) => post.slug);
}

module.exports = { buildReport, reportSlugs, splitSentences, leadFirstSentence, topics, findFinding };
