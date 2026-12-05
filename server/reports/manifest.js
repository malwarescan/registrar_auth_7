// The committed report manifest (reports/manifest.json, written by npm run build:pdfs): one entry
// per approved post with its PDF's page count and sha256. The article link and JSON-LD read it, so a
// post gets a report link only when its PDF is committed.
const fs = require("fs");
const path = require("path");
const { reportPath } = require("./report-config");

const REPORTS_DIR = path.join(__dirname, "..", "..", "reports");
const MANIFEST_PATH = path.join(REPORTS_DIR, "manifest.json");

let cache = null;
function readManifest() {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  } catch {
    cache = { reports: [] };
  }
  return cache;
}

/** { slug, path, pages, sha256, bytes } for a committed report, or null. */
function reportFor(slug) {
  const entry = readManifest().reports.find((item) => item.slug === slug);
  if (!entry || !fs.existsSync(path.join(REPORTS_DIR, `${slug}.pdf`))) return null;
  return { ...entry, path: reportPath(slug) };
}

/** Absolute file path of a committed report PDF. */
const reportFile = (slug) => path.join(REPORTS_DIR, `${slug}.pdf`);

module.exports = { REPORTS_DIR, MANIFEST_PATH, readManifest, reportFor, reportFile };
