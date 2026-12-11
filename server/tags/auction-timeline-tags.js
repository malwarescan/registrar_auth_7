// Rule-based tags for the two-registrar timeline table on
// /guides/how-do-expired-domain-auctions-work (new-sites/TAGS-SPEC.md).
// Each registrar's day counts are typed records with the guide SOURCES key and
// the date it was checked. With two registrars, any tag fires on 1 of 2 rows
// (50%, above the 45% line), so these tags are stated as sentences, not badges.

const SENTENCE_SHARE = 0.45;

// Day counts after expiration, as each registrar publishes them.
const REGISTRARS = [
  { key: "namesilo", name: "NameSilo", listedDay: 5, finalDay: 41, source: "namesiloFaq", checked: "2026-11-30" },
  { key: "godaddy", name: "GoDaddy", listedDay: 26, finalDay: 43, source: "godaddyTimeline", checked: "2026-11-09" },
];

const TAGS = [
  {
    slug: "earliest-listing",
    label: "earliest auction listing",
    kind: "fact",
    rule: "the registrar's auction lists an expired domain the fewest days after expiration among the registrars in the table; every tie is tagged",
    data: "each registrar's published listing day",
    field: "listedDay",
    pick: Math.min,
    detail: (row, others) => `day ${row.listedDay} after expiration; ${others.map((other) => `${other.name} day ${other.listedDay}`).join(", ")}`,
  },
  {
    slug: "latest-final-day",
    label: "latest final auction day",
    kind: "fact",
    rule: "the registrar's last possible auction day, counted from expiration, is the latest among the registrars in the table; every tie is tagged",
    data: "each registrar's published last auction day",
    field: "finalDay",
    pick: Math.max,
    detail: (row, others) => `day ${row.finalDay} after expiration; ${others.map((other) => `${other.name} day ${other.finalDay}`).join(", ")}`,
  },
];

function formatDate(iso) {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${date.getUTCDate()} ${date.toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${date.getUTCFullYear()}`;
}

function computeTimelineTags(rows = REGISTRARS) {
  return TAGS.map((tag) => {
    const target = tag.pick(...rows.map((row) => row[tag.field]));
    const hits = rows.filter((row) => row[tag.field] === target);
    const share = hits.length / rows.length;
    const dates = rows.map((row) => `${formatDate(row.checked)} (${row.name})`);
    return {
      ...tag,
      mode: hits.length === 0 ? "none" : share > SENTENCE_SHARE ? "sentence" : "badge",
      count: hits.length,
      total: rows.length,
      services: hits.map((row) => ({ name: row.name, detail: tag.detail(row, rows.filter((other) => other !== row)) })),
      checked: dates,
    };
  });
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function summarySentences(result = computeTimelineTags()) {
  return result
    .filter((tag) => tag.mode !== "none")
    .map((tag) => {
      const checked = `checked ${tag.checked.join(" and ")}`;
      return `${capital(tag.label)}: ${tag.services.map((service) => `${service.name} (${service.detail})`).join(", ")}; ${checked}.`;
    });
}

function methodLines(result = computeTimelineTags()) {
  return result.map((tag) => {
    const where =
      tag.mode === "sentence"
        ? `fires on ${tag.count} of ${tag.total} registrars, more than 45%, so it is stated once in a sentence instead of a badge`
        : `fires on ${tag.count} of ${tag.total} registrars`;
    return `${capital(tag.label)} (${tag.kind} tag): ${tag.rule}. Data: ${tag.data}. It ${where}.`;
  });
}

module.exports = { REGISTRARS, TAGS, computeTimelineTags, summarySentences, methodLines };
