// PDF reports (npm run build:pdfs): every approved post has a committed PDF whose manifest entry
// matches the file, the article links it, the PDF text carries the post title, the lead's numbers
// and no disclosure, and /reports/<slug>.pdf is served as application/pdf with a canonical Link
// header pointing at the article. The article's JSON-LD carries the PDF as its encoding.
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync, spawn } = require("child_process");

const { listPosts, listPublishedPosts, renderPost } = require("../server/blog/posts");
const { renderBlogPostPage, plainText, resolveBlogRoute } = require("../server/renderers/blog-renderer");
const { readManifest, reportFor, REPORTS_DIR } = require("../server/reports/manifest");
const { reportPath } = require("../server/reports/report-config");
const { LACK_PATTERN, BLANK_CELL_NOTE } = require("../server/blank-cell");

const BASE = "https://urlsnatcher.com";
const ROOT = path.join(__dirname, "..");

/** PDF text: pdftotext when installed, otherwise pdf.js (dev dependency). */
async function pdfText(file) {
  try {
    return execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      text += content.items.map((item) => item.str + (item.hasEOL ? "\n" : "")).join("") + "\n";
    }
    return text;
  }
}

/** Line breaks after a hyphen join the word again; all other whitespace collapses to one space. */
const normalize = (text) => String(text).replace(/-\s*\n\s*/g, "-").replace(/\s+/g, " ").trim();

const published = listPublishedPosts().map(renderPost);

test("every approved post has a committed PDF whose manifest entry matches the file; drafts have none", () => {
  const manifest = readManifest();
  const approved = new Set(published.map((post) => post.slug));
  for (const post of published) {
    const entry = manifest.reports.find((item) => item.slug === post.slug);
    assert.ok(entry, `${post.slug}: no manifest entry (run npm run build:pdfs)`);
    assert.equal(entry.path, reportPath(post.slug));
    const file = path.join(REPORTS_DIR, `${post.slug}.pdf`);
    assert.ok(fs.existsSync(file), `${post.slug}: PDF missing`);
    const bytes = fs.readFileSync(file);
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), entry.sha256, `${post.slug}: sha256 differs from the manifest`);
    assert.ok(entry.pages >= 2, `${post.slug}: page count`);
    assert.equal(entry.datePublished, post.datePublished, `${post.slug}: PDF built from an older datePublished`);
    assert.equal(entry.dateModified, post.dateModified, `${post.slug}: PDF built from an older dateModified (rebuild the PDFs)`);
  }
  for (const file of fs.readdirSync(REPORTS_DIR).filter((name) => name.endsWith(".pdf"))) {
    assert.ok(approved.has(file.slice(0, -4)), `${file}: no approved post (drafts get no PDF)`);
  }
  for (const post of listPosts(true).filter((item) => item.status !== "approved")) {
    assert.equal(resolveBlogRoute(reportPath(post.slug)), null, `${post.slug}: draft must not resolve a report`);
  }
});

test("the article links its PDF under the lead and carries it in the JSON-LD within the first 32KB", () => {
  for (const post of published) {
    const report = reportFor(post.slug);
    const html = renderBlogPostPage(post.slug, BASE, { includeDrafts: false });
    const link = `<a href="${report.path}" type="application/pdf">Download the full report (PDF, ${report.pages} pages)</a>`;
    assert.ok(html.includes(link), `${post.slug}: report link missing`);
    const lead = html.indexOf('class="blog-answer"');
    const linkAt = html.indexOf(link);
    assert.ok(lead > 0 && linkAt > lead && linkAt < html.indexOf('class="blog-crumbs"'), `${post.slug}: report link is not directly under the lead`);
    const encoding = `"encoding":{"@type":"MediaObject","encodingFormat":"application/pdf","contentUrl":"${BASE}${report.path}","name":${JSON.stringify(`${post.title} (PDF report)`)}}`;
    const at = html.indexOf(encoding);
    assert.ok(at > 0, `${post.slug}: Article encoding missing`);
    assert.ok(Buffer.byteLength(html.slice(0, at + encoding.length)) < 32 * 1024, `${post.slug}: encoding is past the first 32KB`);
    if (post.dataset) {
      const download = `{"@type":"DataDownload","contentUrl":"${BASE}${report.path}","encodingFormat":"application/pdf"`;
      const dl = html.indexOf(download);
      assert.ok(dl > 0, `${post.slug}: Dataset lacks the PDF DataDownload`);
      assert.ok(Buffer.byteLength(html.slice(0, dl + download.length)) < 32 * 1024, `${post.slug}: PDF DataDownload is past the first 32KB`);
      assert.match(html, /Download this table: .*Download the full report \(PDF, \d+ pages\)<\/a>/, `${post.slug}: dataset download line lacks the PDF link`);
    }
  }
});

test("each PDF's text has the post title and every number in the lead, and no disclosure or lack line", async () => {
  for (const post of published) {
    const text = normalize(await pdfText(path.join(REPORTS_DIR, `${post.slug}.pdf`)));
    assert.ok(text.includes(normalize(post.title)), `${post.slug}: title not in PDF text`);
    const lead = plainText(post.lead.join(" "));
    for (const number of lead.match(/\$?\d[\d,]*(?:\.\d+)?%?/g) || []) assert.ok(text.includes(number), `${post.slug}: lead number ${number} not in PDF text`);
    assert.doesNotMatch(text, /Disclosure|could not|could read|does not say|Not verified|Not on the pages|HTTP 403/i, `${post.slug}: PDF has a disclosure or lack line (owner rule 2026-12-15)`);
    // No lack phrases in the PDF either: table cells are blank and prose says only what sources state.
    assert.doesNotMatch(text.split(BLANK_CELL_NOTE).join(" "), new RegExp(LACK_PATTERN.source, "i"), `${post.slug}: PDF text has a lack phrase`);
    assert.doesNotMatch(text, /\bLLMs?\b|\bAI engines?\b|ChatGPT|Perplexity|\bcitations?\b|\bbest\b|#1\b|\bwinner\b/i, `${post.slug}: PDF text has hub-meta or ranking words`);
  }
});

function request(port, pathname, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: pathname, method }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("/reports/<slug>.pdf is served as application/pdf with a canonical Link header to the article", async (t) => {
  const port = 41000 + Math.floor(Math.random() * 2000);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), PUBLIC_BASE_URL: BASE, NAMESILO_API_KEY: "", DISABLE_AUCTION_REFRESH: "true" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => child.kill());
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start")), 15000);
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes("running on")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("exit", (code) => reject(new Error(`server exited ${code}`)));
  });
  for (const post of published) {
    const res = await request(port, reportPath(post.slug));
    assert.equal(res.status, 200, post.slug);
    assert.equal(res.headers["content-type"], "application/pdf", post.slug);
    assert.equal(res.headers.link, `<${BASE}/blog/${post.slug}>; rel="canonical"`, post.slug);
    assert.equal(res.body.subarray(0, 5).toString(), "%PDF-", post.slug);
    const head = await request(port, reportPath(post.slug), "HEAD");
    assert.equal(head.headers["content-type"], "application/pdf", `${post.slug} HEAD`);
  }
  assert.equal((await request(port, "/reports/not-a-post.pdf")).status, 404);
  const index = (await request(port, "/sitemap.xml")).body.toString();
  const children = [...index.matchAll(/<loc>([^<]+\.xml)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  for (const pathname of ["/sitemap.xml", ...children]) {
    const xml = (await request(port, pathname)).body.toString();
    assert.doesNotMatch(xml, /\/reports\//, `${pathname}: PDF reports must not be in a sitemap`);
  }
});
