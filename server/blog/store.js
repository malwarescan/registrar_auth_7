// Truth layer for /blog: typed facts and dated sources (data/blog/*.json) and
// the RDAP sample. Posts read every price, day count and limit through here,
// and tests/blog.test.js checks every number a post prints against it.
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "..", "data", "blog");
const NOT_VERIFIED = "Not verified";

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
}

const { sources: SOURCES } = readJson("sources.json");
const { facts: FACTS } = readJson("facts.json");
const RDAP_SAMPLE = readJson("rdap-sample-2026-12-03.json");

const FACT_INDEX = new Map(FACTS.map((fact) => [fact.id, fact]));

/** The fact record, or a thrown error: a post can never print a value that is not in the store. */
function fact(id) {
  const record = FACT_INDEX.get(id);
  if (!record) throw new Error(`Unknown blog fact: ${id}`);
  if (!SOURCES[record.source]) throw new Error(`Fact ${id} cites unknown source ${record.source}`);
  return record;
}

/** The fact's value. */
const val = (id) => fact(id).value;

/** "$11.62"; whole amounts keep cents too so they match the stored price exactly. */
function usd(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

/** "26-35" style day range from a [from, to] fact. */
function range(id) {
  const [from, to] = val(id);
  return `${from}-${to}`;
}

/** Dynadot regular price for an extension: { register, renew, restore } or null when not verified. */
function dynadotPrice(tld) {
  const value = val(`dynadot.price.${tld}`);
  return typeof value === "object" ? value : null;
}

/** Restore price as a multiple of the renewal price, one decimal ("8.7"). */
function restoreMultiple(tld) {
  const price = dynadotPrice(tld);
  return (price.restore / price.renew).toFixed(1);
}

/** What missing the grace window adds: restore price minus renewal price. */
function restorePremium(tld) {
  const price = dynadotPrice(tld);
  return Math.round((price.restore - price.renew) * 100) / 100;
}

const DAY_MS =24 * 60 * 60 * 1000;
const daysBetween = (from, to) => Math.floor((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Aggregates of the RDAP sample, recomputed from the rows every time. */
function rdapSummary() {
  const rows = RDAP_SAMPLE.rows;
  const redemption = rows.filter((row) => (row.rdapStatus || []).includes("redemption period"));
  const pendingDelete = rows.filter((row) => (row.rdapStatus || []).includes("pending delete"));
  const renewed = rows.filter((row) => !(row.rdapStatus || []).some((status) => status === "redemption period" || status === "pending delete"));
  const gaps = redemption.map((row) => daysBetween(row.expiration, row.lastChanged)).sort((a, b) => a - b);
  const dates = (list, key) => list.map((row) => row[key].slice(0, 10)).sort();
  const auctionEnds = rows.map((row) => row.auctionEndsOnUtc.slice(0, 10)).sort();
  return {
    queriedAt: RDAP_SAMPLE.queriedAt,
    queriedDate: RDAP_SAMPLE.queriedAt.slice(0, 10),
    total: rows.length,
    redemption: redemption.length,
    pendingDelete: pendingDelete.length,
    renewed: renewed.length,
    renewedExpiryYears: [...new Set(renewed.map((row) => row.expiration.slice(0, 4)))].sort(),
    redemptionExpiryYears: [...new Set(redemption.map((row) => row.expiration.slice(0, 4)))].sort(),
    gapMin: gaps[0],
    gapMax: gaps[gaps.length - 1],
    expiryFirst: dates(redemption, "expiration")[0],
    expiryLast: dates(redemption, "expiration").at(-1),
    lastChangedFirst: dates(redemption, "lastChanged")[0],
    lastChangedLast: dates(redemption, "lastChanged").at(-1),
    auctionEndFirst: auctionEnds[0],
    auctionEndLast: auctionEnds.at(-1),
    registrars: [...new Set(rows.map((row) => row.registrar))],
    example: redemption.find((row) => row.domain === "campcookingsupplies.com"),
  };
}

/** Newest checked date among the sources a post cites (its dateModified). */
function newestChecked(sourceKeys) {
  return sourceKeys.map((key) => SOURCES[key].checked).sort().at(-1);
}

/**
 * Every number the store can justify, as printed strings: fact values (and the
 * numbers inside text facts), Dynadot prices and restore multiples, the RDAP
 * aggregates, and the dates sources were checked or published.
 */
function allowedNumbers() {
  const out = new Set();
  const add = (value) => {
    if (value == null || typeof value === "boolean") return;
    if (Array.isArray(value)) return value.forEach(add);
    if (typeof value === "object") return Object.values(value).forEach(add);
    if (typeof value === "number") {
      out.add(String(value));
      out.add(Number(value).toFixed(2));
      return;
    }
    for (const match of String(value).matchAll(/\d+(?:\.\d+)?/g)) out.add(match[0]);
  };
  for (const record of FACTS) {
    add(record.value);
    add(record.note);
  }
  for (const tld of ["com", "net", "org", "io", "co"]) {
    out.add(restoreMultiple(tld));
    out.add(restorePremium(tld).toFixed(2));
  }
  // Redemption plus pending delete: the most a deleted gTLD name waits before it drops.
  out.add(String(val("icann.rgpDays") + val("icann.pendingDeleteDays")));
  const summary = rdapSummary();
  for (const key of ["total", "redemption", "pendingDelete", "renewed", "gapMin", "gapMax"]) add(summary[key]);
  add(summary.renewedExpiryYears);
  add(summary.redemptionExpiryYears);
  for (const source of Object.values(SOURCES)) {
    add(source.checked);
    add(source.pageDate);
  }
  for (const date of [summary.expiryFirst, summary.expiryLast, summary.lastChangedFirst, summary.lastChangedLast, summary.auctionEndFirst, summary.auctionEndLast]) add(date);
  // RFC numbers and the RDAP example the posts show.
  add([8056]);
  if (summary.example) add([summary.example.registration, summary.example.expiration, summary.example.lastChanged]);
  return out;
}

module.exports = {
  NOT_VERIFIED,
  SOURCES,
  FACTS,
  RDAP_SAMPLE,
  fact,
  val,
  usd,
  range,
  dynadotPrice,
  restoreMultiple,
  restorePremium,
  rdapSummary,
  newestChecked,
  allowedNumbers,
  daysBetween,
};
