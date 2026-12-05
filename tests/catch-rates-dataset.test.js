// The catch-rate post publishes its dataset at /blog/data/dropping-domain-catch-rates.json and .csv.
// These gates check the files exist and parse, agree with each other and with the numbers the post
// prints, carry no individual names, and that the page's Dataset node sits in the first 32KB.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { renderPost, BLOG_POSTS } = require("../server/blog/posts");
const { renderBlogPostPage, resolveBlogRoute, plainText } = require("../server/renderers/blog-renderer");

const SLUG = "dropping-domain-catch-rates";
const DATA = path.join(__dirname, "..", "data", "blog");
const BASE = "https://urlsnatcher.com";
const json = () => JSON.parse(fs.readFileSync(path.join(DATA, `${SLUG}.json`), "utf8"));
const csvRows = () => {
  const [head, ...lines] = fs.readFileSync(path.join(DATA, `${SLUG}.csv`), "utf8").trim().split("\n");
  const cols = head.split(",");
  return lines.map((line) => {
    // Group labels may be quoted and contain commas.
    const cells = [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"')).slice(0, cols.length);
    return Object.fromEntries(cols.map((col, i) => [col, cells[i]]));
  });
};

test("dataset files exist, parse and are self-describing", () => {
  const doc = json();
  for (const key of ["title", "description", "dateModified", "method", "sampleFrame", "n", "columns", "rows", "sources", "license"]) assert.ok(doc[key] !== undefined && doc[key] !== "", key);
  assert.match(doc.dateModified, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(doc.license, "CC BY 4.0");
  for (const column of doc.columns) assert.ok(column.name && column.unit && column.definition, column.name);
  assert.deepEqual(Object.keys(doc.rows[0]), doc.columns.map((column) => column.name));
  for (const source of doc.sources) assert.ok(/^https:\/\//.test(source.url) && /^\d{4}-\d{2}-\d{2}$/.test(source.checked), source.url);
  // Outcome counts add up to n in every row.
  for (const row of doc.rows) {
    assert.equal(row.caught_at_drop + row.registered_later + row.unregistered, row.n, `${row.dimension} / ${row.group}`);
    if (row.n) assert.equal(row.caught_pct, Math.round((1000 * row.caught_at_drop) / row.n) / 10, `${row.dimension} / ${row.group} pct`);
  }
  const overall = doc.rows.find((row) => row.dimension === "overall");
  assert.equal(overall.n, doc.n);
  for (const dimension of ["length", "character type", "decision group", "cohort (SnapNames join-by date)"]) {
    const rows = doc.rows.filter((row) => row.dimension === dimension);
    assert.equal(rows.reduce((sum, row) => sum + row.n, 0), doc.n, dimension);
  }
  const caught = doc.networks.reduce((sum, item) => sum + item.caught_at_drop, 0);
  assert.equal(caught, overall.caught_at_drop, "networks add up to the caught names");
});

test("dataset: aggregates only, never a domain name", () => {
  const text = fs.readFileSync(path.join(DATA, `${SLUG}.json`), "utf8") + fs.readFileSync(path.join(DATA, `${SLUG}.csv`), "utf8");
  const names = text.match(/\b[a-z0-9-]+\.com\b/gi) || [];
  assert.deepEqual(names.filter((name) => !/^(namebright|dropcatch|snapnames|gname|dynadot|godaddy|namesilo|sav|xz|namecheap|web|verisign|onamae)\.com$/i.test(name)), []);
});

test("dataset: CSV matches the JSON rows", () => {
  const doc = json();
  const rows = csvRows();
  assert.equal(rows.length, doc.rows.length);
  rows.forEach((row, i) => {
    for (const column of doc.columns) {
      const expected = doc.rows[i][column.name];
      assert.equal(row[column.name], expected === null ? "" : String(expected), `${i} ${column.name}`);
    }
  });
});

test("dataset: routes serve both files and the post links them near its main table", () => {
  assert.deepEqual(resolveBlogRoute(`/blog/data/${SLUG}.json`), { type: "data", file: `${SLUG}.json` });
  assert.deepEqual(resolveBlogRoute(`/blog/data/${SLUG}.csv`), { type: "data", file: `${SLUG}.csv` });
  const post = renderPost(BLOG_POSTS.find((item) => item.slug === SLUG));
  const html = renderBlogPostPage(SLUG, BASE, { includeDrafts: true });
  assert.match(html, new RegExp(`Download this table: <a href="/blog/data/${SLUG}\\.json">JSON</a> · <a href="/blog/data/${SLUG}\\.csv">CSV</a>`));
  const at = post.blocks.findIndex((block) => block.type === "p" && /Download this table/.test(block.text));
  assert.ok(post.blocks[at - 1]?.type === "table" || post.blocks[at + 1]?.type === "table", "download line sits next to a table");
});

test("dataset: the post's printed numbers match the files", () => {
  const doc = json();
  const post = renderPost(BLOG_POSTS.find((item) => item.slug === SLUG));
  const overall = doc.rows.find((row) => row.dimension === "overall");
  const lead = plainText(post.lead[0]);
  assert.ok(lead.includes(`${overall.n.toLocaleString("en-US")}`), "lead states n");
  assert.ok(lead.includes(`${doc.populationWeighted.caught_pct}%`), "lead states the list-weighted caught share");
  assert.ok(lead.includes(`${overall.caught_pct}% of ${overall.n.toLocaleString("en-US")} sampled`), "lead states the unweighted sample rate");
  const table = post.blocks.find((block) => block.type === "table" && /by length/i.test(block.caption));
  for (const row of doc.rows.filter((item) => item.dimension === "length")) {
    const cells = table.rows.find((cells) => plainText(cells[0]).startsWith(row.group));
    assert.ok(cells, row.group);
    assert.ok(cells.some((cell) => plainText(cell).includes(`${row.caught_pct}%`)), `${row.group}: ${row.caught_pct}%`);
    assert.ok(cells.some((cell) => plainText(cell) === String(row.n)), `${row.group}: n`);
  }
});

test("dataset: Dataset JSON-LD node within the first 32KB, linked from the Article", () => {
  const doc = json();
  const html = renderBlogPostPage(SLUG, BASE, { includeDrafts: true });
  const first = html.slice(0, 32768);
  const match = first.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, "graph in the first 32KB");
  const graph = JSON.parse(match[1])["@graph"];
  const dataset = graph.find((node) => node["@type"] === "Dataset");
  const article = graph.find((node) => node["@type"] === "Article");
  assert.ok(dataset, "Dataset node");
  assert.equal(article.isBasedOn["@id"], dataset["@id"]);
  assert.equal(dataset.subjectOf["@id"], article["@id"]);
  assert.equal(dataset.isAccessibleForFree, true);
  assert.equal(dataset.dateModified, doc.dateModified);
  assert.ok(dataset.temporalCoverage && dataset.variableMeasured.length >= 3 && dataset.creator["@id"], "coverage, variables, creator");
  // The JSON and CSV files, plus the post's PDF report (tests/reports.test.js).
  assert.deepEqual(dataset.distribution.map((item) => item.contentUrl).sort(), [`${BASE}/blog/data/${SLUG}.csv`, `${BASE}/blog/data/${SLUG}.json`, `${BASE}/reports/${SLUG}.pdf`]);
  for (const item of dataset.distribution) assert.ok(item["@type"] === "DataDownload" && item.encodingFormat && item.dateModified, item.contentUrl);
});
