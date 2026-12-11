// Print HTML for one PDF report (scripts/build-report-pdfs.js renders it with Chrome). Layout:
// cover, key findings, charts, the post's tables, method and limits, sources, dataset links, and
// the site's disclosure alone on the last page. All text comes from server/reports/report-data.js.
const { parseInline } = require("../renderers/blog-renderer");
const { BYLINE } = require("../renderers/blog-renderer");
const { renderSiteLogoSvg } = require("../snatch-wordmark-html");
const { renderBarChart, BRAND } = require("./charts");
const { blankFiller } = require("../blank-cell");

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Inline [label](href), **bold** and `code`, with site-relative links made absolute. */
function inline(text, baseUrl) {
  return parseInline(String(text))
    .map((part) => {
      if (part.kind === "link") {
        const href = part.href.startsWith("/") ? `${baseUrl}${part.href}` : part.href;
        return `<a href="${esc(href)}">${esc(part.text)}</a>`;
      }
      if (part.kind === "bold") return `<strong>${esc(part.text)}</strong>`;
      if (part.kind === "code") return `<code>${esc(part.text)}</code>`;
      return esc(part.text);
    })
    .join("");
}

function tableHtml(table, number, baseUrl) {
  return `<table>
  <caption><span class="num">Table ${number}.</span> ${inline(table.caption, baseUrl)}</caption>
  <thead><tr>${table.columns.map((column) => `<th scope="col">${esc(column)}</th>`).join("")}</tr></thead>
  <tbody>${table.rows.map((row) => `<tr>${row.map((cell) => `<td>${inline(blankFiller(cell), baseUrl)}</td>`).join("")}</tr>`).join("\n")}</tbody>
</table>`;
}

function sourceLine(source) {
  return source.linked === false ? `${esc(source.label)}, checked ${esc(source.checked)}` : `${esc(source.label)}, ${esc(source.absoluteUrl)}, checked ${esc(source.checked)}`;
}

function chartHtml(chart, baseUrl) {
  const source = { ...chart.source, absoluteUrl: chart.source.url.startsWith("/") ? `${baseUrl}${chart.source.url}` : chart.source.url };
  const data = chart.tableNumber ? `Data: Table ${chart.tableNumber} in this report, as printed in the article.` : "Data: the article's own dataset, as stated in its lead.";
  const skipped = chart.skipped.length ? ` Not plotted (no number in every plotted column): ${chart.skipped.map(esc).join(", ")}.` : "";
  return `<figure class="chart">
  <h3>${esc(chart.title)}</h3>
  ${renderBarChart(chart)}
  <figcaption>${esc(data)} Source: ${sourceLine(source)}.${skipped}</figcaption>
</figure>`;
}

function blockHtml(block, baseUrl) {
  if (block.type === "p") return `<p>${inline(block.text, baseUrl)}</p>`;
  if (block.type === "h3") return `<h3>${esc(block.text)}</h3>`;
  if (block.type === "list") {
    const tag = block.ordered ? "ol" : "ul";
    return `<${tag}>${block.items.map((item) => `<li>${inline(item, baseUrl)}</li>`).join("")}</${tag}>`;
  }
  return "";
}

const STYLES = `
  @page { size: Letter; margin: 0.6in 0.6in 0.75in; }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; background: #fff; font: 9.5pt/1.5 "Helvetica Neue", Helvetica, Arial, sans-serif; color: #111827; font-variant-ligatures: none; font-feature-settings: "liga" 0, "clig" 0; }
  a { color: ${BRAND.blue}; text-decoration: none; }
  code { font: 8.5pt Menlo, Consolas, monospace; }
  h2 { font-size: 15pt; margin: 0 0 10px; color: ${BRAND.ink}; border-bottom: 2px solid ${BRAND.blue}; padding-bottom: 4px; break-after: avoid; }
  h3 { font-size: 11pt; margin: 18px 0 6px; color: ${BRAND.ink}; break-after: avoid; }
  section { break-before: page; }
  .cover { break-before: auto; break-after: page; min-height: 9.4in; display: flex; flex-direction: column; background: #f8f7f4; padding: 0.5in 0.45in; border-top: 10px solid ${BRAND.blue}; }
  .cover .logo svg { width: 230px; height: auto; display: block; }
  .cover .byline { margin: 6px 0 0; font-size: 9pt; color: ${BRAND.muted}; letter-spacing: 0.02em; }
  .cover h1 { font-size: 22pt; line-height: 1.22; margin: 1.1in 0 18px; color: ${BRAND.ink}; }
  .cover .lead { font-size: 11.5pt; line-height: 1.55; color: #1f2937; }
  .cover .dates { margin-top: auto; padding-top: 16px; border-top: 1px solid #d1d5db; font-size: 9pt; color: #374151; }
  .findings li { margin: 0 0 8px; }
  figure.chart { margin: 0 0 22px; break-inside: avoid; }
  figure.chart svg { width: 100%; height: auto; display: block; }
  figcaption { font-size: 8pt; color: #374151; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin: 0 0 18px; font-size: 7.6pt; line-height: 1.35; }
  caption { break-after: avoid; text-align: left; font-weight: 600; font-size: 8.5pt; padding: 0 0 5px; caption-side: top; }
  caption .num { color: ${BRAND.blue}; }
  thead { display: table-header-group; }
  th, td { border: 1px solid #d1d5db; padding: 4px 5px; text-align: left; vertical-align: top; overflow-wrap: break-word; background: #fff; }
  th { background: #eef2ff; color: ${BRAND.ink}; }
  tr { break-inside: avoid; }
  .sources li { margin: 0 0 4px; overflow-wrap: anywhere; }
  .dataset li { overflow-wrap: anywhere; }
  .from-dataset { font-size: 9pt; color: #374151; }
  .disclosure p { font-size: 10pt; border-left: 3px solid ${BRAND.blue}; padding-left: 12px; }
`;

/** Footer for every page: site name, article URL and page number (Chrome fills the page spans). */
function footerTemplate(report) {
  return `<div style="width:100%;margin:0 0.6in;font:7.5px Helvetica, Arial, sans-serif;color:#4b5563;display:flex;justify-content:space-between;">
<span>${esc(report.siteName)} · ${esc(report.articleUrl)}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
}

function renderReportHtml(report) {
  const base = report.baseUrl;
  const sources = report.sources.map((source) => ({ ...source, absoluteUrl: source.url.startsWith("/") ? `${base}${source.url}` : source.url }));
  const findings = report.findings
    .map((finding) => `<li>${inline(finding.text, base)}${finding.addedCites.length ? ` ${finding.addedCites.map((cite) => inline(cite, base)).join(" ")}` : ""}</li>`)
    .join("\n");
  const charts = report.charts.length
    ? `<section class="charts"><h2>Charts</h2>\n${report.charts.map((chart) => chartHtml(chart, base)).join("\n")}</section>`
    : "";
  const tables = `<section class="tables"><h2>Tables</h2>\n${report.tables.map((table, index) => tableHtml(table, index + 1, base)).join("\n")}</section>`;
  const methodParts = [
    ...report.method.map((text) => `<p>${inline(text, base)}</p>`),
    ...(report.datasetMethod
      ? [
          `<h3>From the dataset file</h3>`,
          `<p class="from-dataset"><strong>Method:</strong> ${esc(report.datasetMethod.method)}</p>`,
          `<p class="from-dataset"><strong>Sample frame:</strong> ${esc(report.datasetMethod.sampleFrame)}</p>`,
        ]
      : []),
    ...(report.limits ? [`<h3>${esc(report.limits.heading)}</h3>`, ...report.limits.blocks.map((block) => blockHtml(block, base))] : []),
  ];
  const method = methodParts.length ? `<section class="method"><h2>Method, sample frame and limits</h2>\n${methodParts.join("\n")}</section>` : "";
  const dataset = report.datasetLinks.length
    ? `<h2 style="margin-top:22px">Dataset</h2><ul class="dataset">${report.datasetLinks.map((url) => `<li><a href="${esc(url)}">${esc(url)}</a></li>`).join("")}</ul>`
    : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(report.title)}</title>
<meta name="author" content="${esc(report.siteName)}" />
<meta name="description" content="${esc(report.leadFirstSentence)}" />
<meta name="keywords" content="${esc(report.keywords.join(", "))}" />
<link rel="canonical" href="${esc(report.articleUrl)}" />
<style>${STYLES}</style>
</head>
<body>
<header class="cover">
  <div class="logo">${renderSiteLogoSvg()}</div>
  <p class="byline">${esc(BYLINE)}</p>
  <h1>${esc(report.title)}</h1>
  ${report.lead.map((text) => `<p class="lead">${inline(text, base)}</p>`).join("\n  ")}
  <p class="dates">Published ${esc(report.datePublished)} · Updated ${esc(report.dateModified)} · <a href="${esc(report.articleUrl)}">${esc(report.articleUrl)}</a></p>
</header>
<main>
<section class="findings-section"><h2>Key findings</h2>
<ul class="findings">
${findings}
</ul></section>
${charts}
${tables}
${method}
<section class="sources"><h2>Sources</h2>
<ol>${sources.map((source) => `<li>${source.linked === false ? sourceLine(source) : `${esc(source.label)}, <a href="${esc(source.absoluteUrl)}">${esc(source.absoluteUrl)}</a>, checked ${esc(source.checked)}`}</li>`).join("\n")}</ol>
${dataset}
</section>
<section class="disclosure"><h2>Disclosure</h2>
<p>${esc(report.disclosure)}</p>
</section>
</main>
</body>
</html>`;
}

module.exports = { renderReportHtml, footerTemplate };
