// Rule-based row tags for backorder-service comparison tables
// (new-sites/TAGS-SPEC.md, rules 1-12). A tag is never placed by hand: each
// one is a published rule run over the typed facts in data/blog/facts.json
// (value + source key + checked date), the same rule for every service in the
// table. If a fact changes, the tag moves.
//
// - A tag that fires on more than 45% of a table's rows is not badged; it is
//   stated once in a summary sentence (rule 9).
// - At most one badge per cell; when two tags target the same cell, the one
//   listed first in TAGS wins the badge and both keep their sentences.
// - Superlatives need at least two comparable verified values and name every
//   tie (rule 5).
// - Nothing is ever tagged for a missing fact (rule 4): a service without a
//   verified fact simply gets no tag.
const { SOURCES, FACTS, NOT_VERIFIED } = require("../blog/store");

const SENTENCE_SHARE = 0.45;

const FACT_INDEX = new Map(FACTS.map((record) => [record.id, record]));

/** The fact record when it holds a verified value; otherwise null. */
function known(id) {
  const record = id ? FACT_INDEX.get(id) : null;
  return record && record.value !== NOT_VERIFIED ? record : null;
}

// Which fact backs each field, per service. A service listed with only a name
// has no verified backorder facts in the store and never carries a tag.
const SERVICE_FACTS = {
  catchclub: {
    name: "catch.club",
    chargeOnSuccess: "catchclub.chargeOnSuccess",
    prefundReturned: "catchclub.prefundReturned",
    auctionDays: "catchclub.auctionDays",
    auctionAccess: "catchclub.auctionAccess",
    custodyDays: "catchclub.trusteeDays",
    extensions: "catchclub.extensions",
  },
  dropcatch: {
    name: "DropCatch",
    chargeOnSuccess: "dropcatch.placeFree",
    price: "dropcatch.price",
    registrationIncluded: "dropcatch.registrationIncluded",
    auctionDays: "dropcatch.auctionDays",
    auctionAccess: "dropcatch.auctionAccess",
    extensions: "dropcatch.extensions",
  },
  dynadot: {
    name: "Dynadot",
    chargeOnSuccess: "dynadot.backorderChargeOnSuccess",
    price: "dynadot.backorderPrice",
    auctionDays: "dynadot.backorderAuctionDays",
    auctionAccess: "dynadot.auctionAccess",
    depositPct: "dynadot.depositPct",
    depositThreshold: "dynadot.depositThreshold",
    extensions: "dynadot.backorderExtensions",
  },
  parkio: {
    name: "Park.io",
    chargeOnSuccess: "parkio.chargeOnSuccess",
    price: "parkio.price",
    registrationIncluded: "parkio.registrationIncluded",
    auctionTrigger: "parkio.auctionTrigger",
    auctionDays: "parkio.auctionDays",
    deleteBeforeDrop: "parkio.deleteBeforeDrop",
    refundFeePct: "parkio.creditRefundFeePct",
    extensions: "parkio.extensionList",
  },
  godaddy: { name: "GoDaddy" },
  namecom: { name: "Name.com" },
  namejet: { name: "NameJet" },
  snapnames: { name: "SnapNames" },
};

/** { field: fact record } for one service, verified facts only. */
function serviceFacts(key) {
  const spec = SERVICE_FACTS[key];
  if (!spec) throw new Error(`Unknown backorder service: ${key}`);
  const out = {};
  for (const [field, id] of Object.entries(spec)) {
    if (field === "name") continue;
    const record = known(id);
    if (record) out[field] = record;
  }
  return out;
}

const days = (record) => `${record.value[0]}-${record.value[1]} days`;
const money = (amount) => `$${Number(amount).toLocaleString("en-US")}`;

// Display order inside a cell is precedence order: the first tag that fires
// for a cell gets the badge. Specific tags come before generic ones.
// kind: "positive" (a stated benefit), "warning" (a stated cost or wait),
// "fact" (a neutral rule or measurement). Warnings are styled differently so
// they cannot read as an award (rule 11).
const TAGS = [
  {
    slug: "lowest-backorder-price",
    data: "each service's published price per caught domain",
    label: "lowest backorder price",
    kind: "positive",
    columns: ["price"],
    rule: "the flat dollar price per caught domain equals the lowest verified flat price in the table; needs at least two verified flat prices, and every tie is tagged",
    uses: ["price"],
    applies: (f, ctx) => ctx.flatPrices.length >= 2 && typeof f.price?.value === "number" && f.price.value === Math.min(...ctx.flatPrices),
    detail: (f) => money(f.price.value),
    noneNote: (ctx) => `${ctx.flatPrices.length} verified flat ${ctx.flatPrices.length === 1 ? "price" : "prices"} in the table`,
  },
  {
    slug: "registration-included",
    data: "each service's pricing or FAQ statement on what the price includes",
    label: "registration included",
    kind: "positive",
    columns: ["price"],
    rule: "the service's own page states that the backorder price includes the domain's registration",
    uses: ["registrationIncluded", "price"],
    applies: (f) => Boolean(f.registrationIncluded),
    detail: (f) =>
      typeof f.price?.value === "number"
        ? `${money(f.price.value)} with registration`
        : typeof f.registrationIncluded.value === "string"
          ? `${f.registrationIncluded.value} included, price varies by extension`
          : "",
  },
  {
    slug: "prefund-returned",
    data: "each service's statement on prefunded balances",
    label: "prefund returned",
    kind: "positive",
    columns: ["refund", "charge"],
    rule: "the service's own page states that money you prefund for a backorder returns to your balance when the catch fails",
    uses: ["prefundReturned"],
    applies: (f) => f.prefundReturned?.value === true,
    detail: () => "returns to your available balance if the catch fails",
  },
  {
    slug: "cancel-before-drop",
    data: "each service's statement on cancelling orders",
    label: "cancel before drop",
    kind: "positive",
    columns: ["charge"],
    rule: "the service's own page states you can delete a backorder order before the domain's drop date",
    uses: ["deleteBeforeDrop"],
    applies: (f) => f.deleteBeforeDrop?.value === true,
    detail: () => "delete the order before the drop date",
  },
  {
    slug: "no-charge-unless-caught",
    data: "each service's statement on when it charges",
    label: "no charge unless caught",
    kind: "positive",
    columns: ["charge"],
    rule: "the service's own page states it charges only when it catches the domain",
    uses: ["chargeOnSuccess"],
    applies: (f) => f.chargeOnSuccess?.value === true,
    detail: () => "",
  },
  {
    slug: "backorder-holders-only",
    data: "each service's statement on who can bid in a contested auction",
    label: "backorder holders only",
    kind: "fact",
    columns: ["auction"],
    rule: "the service's own page states that the auction for a contested catch is open only to people who placed a backorder",
    uses: ["auctionAccess", "auctionDays"],
    applies: (f) => f.auctionAccess?.value === "backorder holders only",
    detail: (f) => (f.auctionDays ? `typically ${days(f.auctionDays)}` : ""),
  },
  {
    slug: "shortest-auction",
    data: "each service's published auction length in days",
    label: "shortest auction",
    kind: "fact",
    columns: ["auction"],
    rule: "the longest auction length the service publishes equals the shortest such length in the table; needs at least two published lengths, and every tie is tagged",
    uses: ["auctionDays"],
    applies: (f, ctx) => ctx.auctionMax.length >= 2 && Array.isArray(f.auctionDays?.value) && f.auctionDays.value[1] === Math.min(...ctx.auctionMax),
    detail: (f, ctx) => {
      const others = ctx.auctionRows.filter((row) => row.days.value[1] !== f.auctionDays.value[1]).map((row) => `${row.name} ${days(row.days)}`);
      return `${days(f.auctionDays)}${others.length ? `; ${others.join(", ")}` : ""}`;
    },
  },
  {
    slug: "bid-deposit",
    data: "each service's auction deposit rule",
    label: "bid deposit",
    kind: "warning",
    columns: ["auction"],
    rule: "the service's own page requires a deposit before you can place a large auction bid",
    uses: ["depositPct", "depositThreshold"],
    applies: (f) => Boolean(f.depositPct && f.depositThreshold),
    detail: (f) => `${f.depositPct.value}% of any bid over ${money(f.depositThreshold.value)}`,
  },
  {
    slug: "auction-if-contested",
    data: "each service's statement on what happens when several people backorder",
    label: "auction if contested",
    kind: "fact",
    columns: ["auction"],
    rule: "the service's own page states that a caught domain with more than one backorder goes to an auction",
    uses: ["auctionAccess", "auctionDays", "auctionTrigger"],
    applies: (f) => Boolean(f.auctionAccess || f.auctionDays || f.auctionTrigger),
    detail: (f) =>
      [
        f.auctionAccess?.value === "public" ? "public" : f.auctionAccess?.value === "backorder holders only" ? "backorder holders only" : "",
        f.auctionTrigger?.value === "same price" ? "when two or more backorder at the same price" : "",
        f.auctionDays ? (f.auctionAccess?.value === "backorder holders only" ? `typically ${days(f.auctionDays)}` : days(f.auctionDays)) : "",
      ]
        .filter(Boolean)
        .join(", "),
  },
  {
    slug: "refund-fee",
    data: "each service's refund terms",
    label: "refund fee",
    kind: "warning",
    columns: ["refund"],
    rule: "the service's own page charges a fee to refund account credit",
    uses: ["refundFeePct"],
    applies: (f) => Boolean(f.refundFeePct),
    detail: (f) => `${f.refundFeePct.value}% on account-credit refunds`,
  },
  {
    slug: "custody-period",
    data: "each service's statement on when a caught domain is delivered",
    label: "custody period",
    kind: "warning",
    columns: ["custody"],
    rule: "the service's own page states it holds a caught domain for a set number of days before delivering it to your account",
    uses: ["custodyDays"],
    applies: (f) => Boolean(f.custodyDays),
    detail: (f) => `${f.custodyDays.value} days before delivery`,
  },
  {
    slug: "lists-com",
    data: "each service's list of extensions",
    label: "lists .com",
    kind: "fact",
    columns: ["extensions"],
    rule: "the service's own page names .com among the extensions it takes backorders for",
    uses: ["extensions"],
    applies: (f) => /(^|[\s,])\.com\b/i.test(String(f.extensions?.value || "")),
    detail: () => "",
  },
];

const TAG_INDEX = new Map(TAGS.map((tag) => [tag.slug, tag]));

function tagDef(slug) {
  const tag = TAG_INDEX.get(slug);
  if (!tag) throw new Error(`Unknown tag: ${slug}`);
  return tag;
}

/**
 * Runs every tag rule over the services in one table.
 * rows: service keys in table order. columns: the logical columns the table
 * has ("price", "charge", "auction", "refund", "custody", "extensions").
 * Tags whose column the table lacks are not used on that table.
 */
function computeTags(rows, columns) {
  const facts = rows.map((key) => ({ key, name: SERVICE_FACTS[key].name, facts: serviceFacts(key) }));
  const ctx = {
    flatPrices: facts.map((row) => row.facts.price?.value).filter((value) => typeof value === "number"),
    auctionRows: facts.filter((row) => Array.isArray(row.facts.auctionDays?.value)).map((row) => ({ name: row.name, days: row.facts.auctionDays })),
  };
  ctx.auctionMax = ctx.auctionRows.map((row) => row.days.value[1]);

  const tags = TAGS.filter((tag) => tag.columns.some((column) => columns.includes(column))).map((tag) => {
    const column = tag.columns.find((item) => columns.includes(item));
    const hits = facts.filter((row) => tag.applies(row.facts, ctx));
    const share = hits.length / rows.length;
    const mode = hits.length === 0 ? "none" : share > SENTENCE_SHARE ? "sentence" : "badge";
    const used = hits.flatMap((row) => tag.uses.map((field) => row.facts[field]).filter(Boolean));
    const checked = [...new Set(used.map((record) => SOURCES[record.source].checked))].sort();
    return {
      slug: tag.slug,
      label: tag.label,
      kind: tag.kind,
      rule: tag.rule,
      data: tag.data,
      note: hits.length === 0 && tag.noneNote ? tag.noneNote(ctx) : "",
      column,
      mode,
      share,
      count: hits.length,
      total: rows.length,
      services: hits.map((row) => ({ key: row.key, name: row.name, detail: tag.detail(row.facts, ctx) })),
      facts: used.map((record) => record.id),
      sources: [...new Set(used.map((record) => record.source))],
      checked,
    };
  });

  // One badge per cell: the first badge-mode tag (TAGS order) for that row and column.
  const cells = {};
  const rowTags = {};
  for (const row of facts) {
    cells[row.key] = {};
    rowTags[row.key] = tags.filter((tag) => tag.services.some((service) => service.key === row.key)).map((tag) => tag.slug);
    for (const tag of tags) {
      if (tag.mode !== "badge" || cells[row.key][tag.column]) continue;
      if (tag.services.some((service) => service.key === row.key)) cells[row.key][tag.column] = tag.slug;
    }
  }
  return { tags, cells, rowTags, rows };
}

function listNames(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** "2026-12-03" -> "3 December 2026" (guide style) or kept ISO (blog style). */
function formatDate(iso, style) {
  if (style === "iso") return iso;
  const date = new Date(`${iso}T00:00:00Z`);
  return `${date.getUTCDate()} ${date.toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${date.getUTCFullYear()}`;
}

function checkedText(dates, style) {
  if (!dates.length) return "";
  const first = formatDate(dates[0], style);
  const last = formatDate(dates.at(-1), style);
  return first === last ? `checked ${first}` : `checked ${first} to ${last}`;
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * One sentence per tag that fires (rules 3 and 8): the tag name, every
 * service it fires on with its number, and the check date.
 */
function summarySentences(result, { dateStyle = "long" } = {}) {
  return result.tags
    .filter((tag) => tag.mode !== "none")
    .map((tag) => {
      const names = tag.services.map((service) => (service.detail ? `${service.name} (${service.detail})` : service.name));
      return `${capital(tag.label)}: ${listNames(names)}; ${checkedText(tag.checked, dateStyle)}.`;
    });
}

/** "How tags are assigned": one line per tag the table uses (rule 2). */
function methodLines(result) {
  return result.tags.map((tag) => {
    const kind = `${tag.kind} tag`;
    const where =
      tag.mode === "badge"
        ? `fires on ${tag.count} of ${tag.total} rows, badged in the ${COLUMN_NAMES[tag.column]} cell`
        : tag.mode === "sentence"
          ? `fires on ${tag.count} of ${tag.total} rows, more than 45%, so it is stated once in a sentence instead of a badge`
          : `fires on 0 of ${tag.total} rows on the check date${tag.note ? ` (${tag.note})` : ""}`;
    return `${capital(tag.label)} (${kind}): ${tag.rule}. Data: ${tag.data}. It ${where}.`;
  });
}

const COLUMN_NAMES = {
  price: "price",
  charge: "charge",
  auction: "auction",
  refund: "refund",
  custody: "control",
  extensions: "extensions",
};

/** The general method paragraph shared by every tagged page. */
const METHOD_INTRO =
  "Tags are computed, never placed by hand: each one is a written rule run over the facts we recorded from each service's own pages (value, source page and check date), and the same rule runs for every row. If a service changes its terms, the tag moves at the next check. A cell carries at most one tag. Warning tags (outlined in orange) mark a stated cost or wait; they are measurements, not awards.";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The in-cell badge (rule 3). */
function badgeHtml(slug) {
  const tag = tagDef(slug);
  return `<span class="tag tag-${tag.kind}" data-tag="${escapeHtml(tag.slug)}" title="${escapeHtml(capital(tag.rule))}">${escapeHtml(tag.label)}</span>`;
}

/** The badge in Markdown copies: "(tag: registration included)" or "(warning: refund fee)". */
function badgeMarkdown(slug) {
  const tag = tagDef(slug);
  return `(${tag.kind === "warning" ? "warning" : "tag"}: ${tag.label})`;
}

/** Tag styles shared by the guide and blog pages. */
const TAG_STYLES = `
      .tag { display: inline-block; margin: 3px 0 0; padding: 0 7px; border-radius: 999px; font-size: 12px; line-height: 18px; font-weight: 600; white-space: normal; overflow-wrap: anywhere; max-width: 100%; }
      .tag-positive { background: #e8f5ec; color: #14532d; border: 1px solid #9fd3b0; }
      .tag-fact { background: #eef2ff; color: #1e3a8a; border: 1px solid #c7d2fe; }
      .tag-warning { background: #fff; color: #9a3412; border: 1px dashed #ea580c; border-radius: 4px; }
      .tag-summary { font-size: 14px; }
      .tag-summary li { margin: 0 0 4px; }`;

module.exports = {
  SENTENCE_SHARE,
  SERVICE_FACTS,
  TAGS,
  METHOD_INTRO,
  TAG_STYLES,
  serviceFacts,
  computeTags,
  summarySentences,
  methodLines,
  badgeHtml,
  badgeMarkdown,
  tagDef,
};
