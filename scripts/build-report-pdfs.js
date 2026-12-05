#!/usr/bin/env node
// npm run build:pdfs: renders a branded PDF report for every approved /blog post from the print
// template (server/reports/print-template.js), fed by the same post data the article uses. Writes
// reports/<slug>.pdf and reports/manifest.json (slug, page count, sha256). Draft posts get no PDF,
// and PDFs of posts that are no longer approved are removed. Needs Chrome (CHROME_PATH or the
// default macOS path); production serves the committed files and never runs this.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");
const { PDFDocument } = require("pdf-lib");
const { buildReport, reportSlugs } = require("../server/reports/report-data");
const { renderReportHtml, footerTemplate } = require("../server/reports/print-template");
const { REPORTS_DIR, MANIFEST_PATH } = require("../server/reports/manifest");
const { reportPath } = require("../server/reports/report-config");

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const utcDate = (iso) => new Date(`${iso}T00:00:00Z`);

async function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage();
  const slugs = reportSlugs();
  const entries = [];
  try {
    for (const slug of slugs) {
      const report = buildReport(slug);
      await page.setContent(renderReportHtml(report), { waitUntil: "load" });
      const raw = await page.pdf({
        format: "Letter",
        preferCSSPageSize: true,
        printBackground: true,
        tagged: true,
        outline: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: footerTemplate(report),
        margin: { top: "0.6in", right: "0.6in", bottom: "0.75in", left: "0.6in" },
      });
      // Document metadata: title, author (the site), subject (the lead's first sentence), keywords
      // (the post's topics), the post's dates and the language.
      const doc = await PDFDocument.load(raw, { updateMetadata: false });
      doc.setTitle(report.title, { showInWindowTitleBar: true });
      doc.setAuthor(report.siteName);
      doc.setSubject(report.leadFirstSentence);
      doc.setKeywords(report.keywords);
      doc.setCreator(report.siteName);
      doc.setProducer(report.siteName);
      doc.setCreationDate(utcDate(report.datePublished));
      doc.setModificationDate(utcDate(report.dateModified));
      doc.setLanguage("en");
      const bytes = Buffer.from(await doc.save({ useObjectStreams: false }));
      fs.writeFileSync(path.join(REPORTS_DIR, `${slug}.pdf`), bytes);
      const entry = {
        slug,
        path: reportPath(slug),
        pages: doc.getPageCount(),
        sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
        bytes: bytes.length,
        datePublished: report.datePublished,
        dateModified: report.dateModified,
      };
      entries.push(entry);
      process.stdout.write(`${slug}: ${entry.pages} pages, ${entry.bytes} bytes\n`);
    }
  } finally {
    await browser.close();
  }
  for (const file of fs.readdirSync(REPORTS_DIR)) {
    if (file.endsWith(".pdf") && !slugs.includes(file.slice(0, -4))) fs.unlinkSync(path.join(REPORTS_DIR, file));
  }
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify({ reports: entries }, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
