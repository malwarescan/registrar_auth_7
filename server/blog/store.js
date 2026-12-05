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
const DNS_CHECK = readJson("rdap-dns-check-2026-12-04.json");
// Catch-rate measurements (aggregates only), published at /blog/data/dropping-domain-catch-rates.json and .csv.
const CATCH_RATES = readJson("dropping-domain-catch-rates.json");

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

const SNAPSHOT_PATH = path.join(DATA_DIR, "..", "namesilo-auctions-snapshot.json");
let snapshotCache = null;
/** The NameSilo expired-auction snapshot (data/namesilo-auctions-snapshot.json), read once. */
function auctionSnapshot() {
  if (!snapshotCache) snapshotCache = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
  return snapshotCache;
}

/** One-decimal percentage of part in whole ("1.1"). */
const pct = (part, whole) => ((part / whole) * 100).toFixed(1);

/**
 * Aggregates of the auction snapshot, recomputed from its rows every time:
 * bid rate, opening bids, creation-year mix (with the bid rate per age band)
 * and the extension mix. Bids are as of the fetch, before the auctions closed.
 */
function auctionSnapshotSummary() {
  const snap = auctionSnapshot();
  const col = Object.fromEntries(snap.fields.map((name, index) => [name, index]));
  const rows = snap.rows.map((row) => ({
    domain: row[col.domain],
    tld: row[col.domain].slice(row[col.domain].indexOf(".") + 1),
    openingBid: row[col.openingBid],
    currentBid: row[col.currentBid],
    bids: row[col.bidsQuantity],
    createdYear: Number(String(row[col.domainCreatedOn]).slice(0, 4)),
    createdMonth: String(row[col.domainCreatedOn]).slice(0, 7),
    endsOn: String(row[col.auctionEndsOnUtc]).slice(0, 10),
  }));
  const total = rows.length;
  const withBid = (list) => list.filter((row) => row.bids > 0).length;
  const band = (label, test) => {
    const list = rows.filter(test);
    const bid = withBid(list);
    return { label, count: list.length, share: pct(list.length, total), withBid: bid, bidRate: pct(bid, list.length) };
  };
  const openings = new Map();
  for (const row of rows) openings.set(row.openingBid, (openings.get(row.openingBid) || 0) + 1);
  const [commonOpening, commonOpeningCount] = [...openings.entries()].sort((a, b) => b[1] - a[1])[0];
  const tldCounts = new Map();
  for (const row of rows) {
    const entry = tldCounts.get(row.tld) || { tld: row.tld, count: 0, withBid: 0 };
    entry.count += 1;
    if (row.bids > 0) entry.withBid += 1;
    tldCounts.set(row.tld, entry);
  }
  const tlds = [...tldCounts.values()].sort((a, b) => b.count - a.count || a.tld.localeCompare(b.tld)).map((entry) => ({ ...entry, share: pct(entry.count, total), bidRate: pct(entry.withBid, entry.count) }));
  const bidCount = withBid(rows);
  const latestYear = Math.max(...rows.map((row) => row.createdYear));
  const latestMonths = [...new Set(rows.filter((row) => row.createdYear === latestYear).map((row) => row.createdMonth))].sort();
  const top = [...rows].sort((a, b) => b.currentBid - a.currentBid)[0];
  const ends = rows.map((row) => row.endsOn).sort();
  /** Age mix within one extension: listings, share first registered in the latest year, count before 2015. */
  const tldAge = (tld) => {
    const list = rows.filter((row) => row.tld === tld);
    const latestCount = list.filter((row) => row.createdYear === latestYear).length;
    return { tld, count: list.length, latestCount, latestShare: pct(latestCount, list.length), old: list.filter((row) => row.createdYear < 2015).length };
  };
  const oldTlds = new Set(rows.filter((row) => row.createdYear < 2015).map((row) => row.tld)).size;
  return {
    fetchedDate: snap.fetchedAtUtc.slice(0, 10),
    fetched: snap.fetchedCount,
    excluded: snap.excludedBrandSafety,
    total,
    withBid: bidCount,
    bidRate: pct(bidCount, total),
    noBid: total - bidCount,
    multiBid: rows.filter((row) => row.bids >= 2).length,
    aboveOpening: rows.filter((row) => row.currentBid > row.openingBid).length,
    bidStillAtOpening: rows.filter((row) => row.bids > 0 && row.currentBid === row.openingBid).length,
    commonOpening,
    commonOpeningCount,
    otherOpenings: total - commonOpeningCount,
    topBid: { domain: top.domain, amount: top.currentBid, bids: top.bids, createdYear: top.createdYear },
    latestYear,
    latestMonths,
    years: {
      latest: band(String(latestYear), (row) => row.createdYear === latestYear),
      middle: band(`2015-${latestYear - 1}`, (row) => row.createdYear >= 2015 && row.createdYear < latestYear),
      old: band("before 2015", (row) => row.createdYear < 2015),
    },
    // The same age bands within .com only, so the age gap is not just the extension mix.
    comYears: {
      latest: band(String(latestYear), (row) => row.tld === "com" && row.createdYear === latestYear),
      middle: band(`2015-${latestYear - 1}`, (row) => row.tld === "com" && row.createdYear >= 2015 && row.createdYear < latestYear),
      old: band("before 2015", (row) => row.tld === "com" && row.createdYear < 2015),
    },
    oldest: Math.min(...rows.map((row) => row.createdYear)),
    tldCount: tlds.length,
    tlds,
    endFirst: ends[0],
    endLast: ends.at(-1),
    daysToFirstEnd: daysBetween(snap.fetchedAtUtc.slice(0, 10), ends[0]),
    daysToLastEnd: daysBetween(snap.fetchedAtUtc.slice(0, 10), ends.at(-1)),
    com: tldAge("com"),
    oldTlds,
  };
}

const addDays = (iso, days) => new Date(Date.parse(iso.slice(0, 10)) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * The December 4 RDAP and DNS re-check of seven sample names, with each redemption
 * name's day in its redemption period and the dates it would reach pending delete and
 * release if \`last changed\` marks its deletion and nobody restores it.
 */
function dnsCheckSummary() {
  const rgp = FACT_INDEX.get("icann.rgpDays").value;
  const pd = FACT_INDEX.get("icann.pendingDeleteDays").value;
  const queriedDate = DNS_CHECK.queriedAt.slice(0, 10);
  const rows = DNS_CHECK.rows.map((row) => {
    const inRedemption = row.rdapStatus.includes("redemption period");
    return {
      ...row,
      inRedemption,
      // Measured from the expiry the auction followed: for a name not deleted, RDAP now shows that date plus one year.
      closeDay: daysBetween(inRedemption ? row.expiration : `${Number(row.expiration.slice(0, 4)) - 1}${row.expiration.slice(4)}`, row.auctionEndsOnUtc.replace(" ", "T") + "Z"),
      deletionDay: inRedemption ? daysBetween(row.expiration, row.lastChanged) : null,
      redemptionDay: inRedemption ? daysBetween(row.lastChanged.slice(0, 10), queriedDate) : null,
      pendingDeleteFrom: inRedemption ? addDays(row.lastChanged, rgp) : null,
      releaseOn: inRedemption ? addDays(row.lastChanged, rgp + pd) : null,
      releaseDay: inRedemption ? daysBetween(row.expiration, row.lastChanged) + rgp + pd : null,
    };
  });
  const redemption = rows.filter((row) => row.inRedemption);
  const renewed = rows.filter((row) => !row.inRedemption);
  const sorted = (list) => [...list].sort();
  return {
    queriedAt: DNS_CHECK.queriedAt,
    queriedDate,
    total: rows.length,
    rows,
    redemption: redemption.length,
    renewed: renewed.length,
    redemptionNxdomain: redemption.filter((row) => row.dnsRcode === "NXDOMAIN").length,
    redemptionWithRdapNs: redemption.filter((row) => row.rdapNameservers.length > 0).length,
    renewedResolving: renewed.filter((row) => row.dnsRcode === "NOERROR" && row.dnsNs.length > 0).length,
    redemptionDayMin: Math.min(...redemption.map((row) => row.redemptionDay)),
    redemptionDayMax: Math.max(...redemption.map((row) => row.redemptionDay)),
    pendingDeleteFirst: sorted(redemption.map((row) => row.pendingDeleteFrom))[0],
    pendingDeleteLast: sorted(redemption.map((row) => row.pendingDeleteFrom)).at(-1),
    releaseFirst: sorted(redemption.map((row) => row.releaseOn))[0],
    releaseLast: sorted(redemption.map((row) => row.releaseOn)).at(-1),
  };
}

/**
 * Days of warning each source gives, computed from the stored timelines and the
 * December 3 RDAP sample (auction close and deletion days of its redemption names).
 */
function warningWindows() {
  const rgp = FACT_INDEX.get("icann.rgpDays").value;
  const pd = FACT_INDEX.get("icann.pendingDeleteDays").value;
  const [nsFrom, nsTo] = FACT_INDEX.get("namesilo.auctionDays").value;
  const [pbFrom, pbTo] = FACT_INDEX.get("porkbun.auctionListDays").value;
  const [ukFrom] = FACT_INDEX.get("uk.redemptionDays").value;
  const ukDrop = FACT_INDEX.get("uk.dropDay").value;
  const sample = RDAP_SAMPLE.rows.filter((row) => (row.rdapStatus || []).includes("redemption period"));
  const closeDays = sample.map((row) => daysBetween(row.expiration, row.auctionEndsOnUtc.replace(" ", "T") + "Z")).sort((a, b) => a - b);
  const deleteDays = sample.map((row) => daysBetween(row.expiration, row.lastChanged)).sort((a, b) => a - b);
  const closeMin = closeDays[0];
  const closeMax = closeDays.at(-1);
  return {
    nsFrom,
    nsTo,
    closeMin,
    closeMax,
    nsWarnMin: closeMin - nsFrom,
    nsWarnMax: closeMax - nsFrom,
    nsWarnFaq: nsTo - nsFrom,
    pbWarn: pbTo - pbFrom,
    deletionWarn: rgp + pd,
    zoneWarn: rgp + pd - 1,
    pendingDeleteWarn: pd,
    ukWarn: ukDrop - ukFrom,
    deleteMin: deleteDays[0],
    deleteMax: deleteDays.at(-1),
    releaseMin: deleteDays[0] + rgp + pd,
    releaseMax: deleteDays.at(-1) + rgp + pd,
    sampleSize: sample.length,
    // The RDAP sample joined to the snapshot: listings with no bid at fetch, and how many of those reached redemption.
    ...(() => {
      const snap = auctionSnapshot();
      const col = Object.fromEntries(snap.fields.map((name, index) => [name, index]));
      const bids = new Map(snap.rows.map((row) => [row[col.domain], row[col.bidsQuantity]]));
      const noBid = RDAP_SAMPLE.rows.filter((row) => bids.get(row.domain) === 0);
      const withBid = RDAP_SAMPLE.rows.filter((row) => bids.get(row.domain) > 0);
      const inRedemption = (row) => (row.rdapStatus || []).includes("redemption period");
      // Names not deleted whose last change came within 12 hours after their auction's scheduled end.
      const notDeleted = RDAP_SAMPLE.rows.filter((row) => !inRedemption(row) && !(row.rdapStatus || []).includes("pending delete"));
      const nearClose = notDeleted.filter((row) => {
        const gap = Date.parse(row.lastChanged) - Date.parse(row.auctionEndsOnUtc.replace(" ", "T") + "Z");
        return gap >= 0 && gap <= 12 * 60 * 60 * 1000;
      });
      return { sampleNotDeleted: notDeleted.length, sampleNotDeletedNearClose: nearClose.length, sampleNoBid: noBid.length, sampleNoBidRedemption: noBid.filter(inRedemption).length, sampleWithBid: withBid.length, sampleWithBidRedemption: withBid.filter(inRedemption).length };
    })(),
  };
}

/**
 * The catch-rate dataset with lookups: row(dimension, group) and network(label). Every number
 * the post prints comes from this file, which is the one served at /blog/data/.
 */
function catchRates() {
  const row = (dimension, group) => {
    const found = CATCH_RATES.rows.find((item) => item.dimension === dimension && item.group === group);
    if (!found) throw new Error(`No catch-rate row ${dimension} / ${group}`);
    return found;
  };
  const network = (label) => CATCH_RATES.networks.find((item) => item.network === label) || { network: label, caught_at_drop: 0, registered_later: 0, distinctRegistrarIdsAmongCatches: 0 };
  return { ...CATCH_RATES, row, network };
}

// Hosts run by the site's operator. Live links to them appear only on posts
// flagged linkOwner (server/blog/posts.js); every other post names them as text.
const OWNER_HOSTS = /(^|\.)(namesilo\.com|saw\.com|catch\.club)$/i;

/** True for an absolute URL on a NameSilo, saw.com or catch.club host. */
function isOwnerUrl(url) {
  try {
    return OWNER_HOSTS.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** True for the root page of an owner host (never linked). */
function isOwnerHomepage(url) {
  try {
    const parsed = new URL(url);
    return OWNER_HOSTS.test(parsed.hostname) && /^\/?$/.test(parsed.pathname) && !parsed.search;
  } catch {
    return false;
  }
}

/** The default anchor: the source label without its trailing note, never a question mark. */
function defaultAnchor(source) {
  return source.anchor || source.label.replace(/\s*\([^)]*\)\s*$/, "").replace(/\?/g, "");
}

/**
 * An inline source for the sentence or cell that states the fact:
 * "([Descriptive anchor](url), checked YYYY-MM-DD)". The date is always the
 * stored checked date. Owner links are turned into plain text by renderPost
 * on posts that are not flagged linkOwner.
 */
function cite(key, anchor) {
  const source = SOURCES[key];
  if (!source) throw new Error(`Unknown blog source: ${key}`);
  const text = anchor || defaultAnchor(source);
  if (/[\[\]?]/.test(text)) throw new Error(`Anchor for ${key} must not contain brackets or a question mark: ${text}`);
  return `([${text}](${source.url}), checked ${source.checked})`;
}

/** cite() for the source behind a fact record. */
function citeFact(id, anchor) {
  return cite(fact(id).source, anchor);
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
  // Auction snapshot aggregates.
  const auctions = auctionSnapshotSummary();
  for (const key of ["fetched", "excluded", "total", "withBid", "bidRate", "noBid", "multiBid", "aboveOpening", "bidStillAtOpening", "commonOpening", "commonOpeningCount", "otherOpenings", "latestYear", "oldest", "tldCount", "fetchedDate", "endFirst", "endLast", "daysToFirstEnd", "daysToLastEnd", "oldTlds"]) add(auctions[key]);
  add(auctions.com);
  add(auctions.topBid);
  add(auctions.latestMonths);
  add(Object.values(auctions.years));
  add(Object.values(auctions.comYears));
  add(auctions.tlds.slice(0, 12));
  // The December 4 RDAP and DNS re-check and the warning windows computed from the stored timelines.
  const check = dnsCheckSummary();
  for (const key of ["total", "redemption", "renewed", "redemptionNxdomain", "redemptionWithRdapNs", "renewedResolving", "redemptionDayMin", "redemptionDayMax"]) add(check[key]);
  for (const row of check.rows) add([row.closeDay, row.deletionDay, row.redemptionDay, row.releaseDay, row.rdapNameservers.length]);
  add(Object.values(warningWindows()));
  // The catch-rate dataset: every value in its rows, networks, frame and summaries.
  add(CATCH_RATES.rows);
  add(CATCH_RATES.networks.map(({ network, ...counts }) => counts));
  add([CATCH_RATES.frame, CATCH_RATES.dropWindowMinutes, CATCH_RATES.sampled, CATCH_RATES.n, CATCH_RATES.speedSecondsAfterFirstCatch, CATCH_RATES.populationWeighted, CATCH_RATES.sameRegistrarAsBefore]);
  add([CATCH_RATES.beforeSnapshot.n, CATCH_RATES.beforeSnapshot.pending_delete, CATCH_RATES.cohortsMeasured.length, CATCH_RATES.cohortsMeasured, CATCH_RATES.catchWindowUtc, CATCH_RATES.laterWindowUtc, CATCH_RATES.beforeLastCheckPerJoinByDate]);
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
  auctionSnapshotSummary,
  dnsCheckSummary,
  warningWindows,
  DNS_CHECK,
  CATCH_RATES,
  catchRates,
  newestChecked,
  allowedNumbers,
  cite,
  citeFact,
  isOwnerUrl,
  isOwnerHomepage,
  daysBetween,
};
