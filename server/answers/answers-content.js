// /answers/<slug>: one page per distinct question from the ChatGPT prompt study
// (citations/tld_hubs/analysis/answer-hubs-2026-12-09). Every number in an
// answer, table cell or FAQ is read from data/answers/evidence.json through
// ctx (server/answers/evidence.js); tests/answers.test.js enforces it.
//
// Rows are alphabetical. A value no source states is a blank cell, NameSilo's included.

const { NOT_VERIFIED, SOURCES, usd, createContext, groupFacts } = require("./evidence");

// A table cell no source fills. Facts the evidence marks "Not verified" are blanked the same way in
// buildAnswer, so no page prints that marker or any other lack wording.
const BLANK = "";

const PUBLISHED = "2026-12-09";
const MODIFIED = "2026-12-09";
const PILLAR = "expired-domains-backorder-guide";
// Answers upgraded on this date with the 21-registrar expiry and restore data
// (the same records as dropcatchguide.com/registrar-expiry-timelines).
const TIMELINE_UPDATE = "2026-12-13";
const TIMELINE_URL = "https://dropcatchguide.com/registrar-expiry-timelines";

/** "A, B and C" */
function listNames(names) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function checkedOf(ctx, id) {
  return ctx.fact(id).checked;
}

// .com restore prices, shared by the restore-fee, redemption and expired-handling
// answers. `renewal` says whether the price includes a renewal year, from the same
// pages; a fact no page states renders as a blank cell.
function restoreRows(ctx) {
  const rows = [
    { name: "101domain", fact: "onezeroone.restoreCom", renewal: "onezeroone.restoreRenewal", covers: "Redemption fee for gTLDs unless otherwise specified", sources: ["onezeroOneRedemption"] },
    { name: "Cloudflare", fact: "cloudflare.restoreFee", renewal: "cloudflare.restoreRenewal", covers: "Restore column of the price list; shown with the renewal fee before you confirm", sources: ["cloudflarePricing", "cloudflareFaq"] },
    { name: "DNSimple", fact: "dnsimple.restoreCom", renewal: "dnsimple.restoreRenewal", covers: "Renewal price plus a restore fee", sources: ["dnsimpleExpiry"] },
    { name: "DreamHost", fact: "dreamhost.restoreCom", renewal: "dreamhost.restoreRenewal", covers: "Redeem column of the registration terms", sources: ["dreamhostTerms"] },
    { name: "Dynadot", fact: "dynadot.restoreCom", renewal: "dynadot.restoreRenewal", covers: "Restore column of the .com price list", sources: ["dynadotPrices", "dynadotRestore"] },
    { name: "Enom", fact: "enom.restoreCom", renewal: "enom.restoreRenewal", covers: "Redemption recovery fee", sources: ["enomRedemption"] },
    { name: "Epik", fact: "epik.redeemCom", renewal: "epik.restoreRenewal", covers: "Listed as the Redeem price", sources: ["epikPrices"] },
    { name: "Gandi", fact: "gandi.restoreCom", renewal: "gandi.restoreRenewal", covers: "A-rate price in USD, excluding VAT", sources: ["gandiPrices"] },
    { name: "GreenGeeks", fact: "greengeeks.restoreCom", renewal: "greengeeks.restoreRenewal", covers: "Fee to renew during the Redemption Grace Period", sources: ["greengeeksExpired"] },
    { name: "Hostinger", fact: "hostinger.restoreCom", renewal: "hostinger.restoreRenewal", covers: "Redemption fee for most domains", sources: ["hostingerErrp"] },
    { name: "Hover", fact: "hover.restoreCom", renewal: "hover.restoreRenewal", covers: "Redemption Recovery fee in the terms of service", sources: ["hoverTos"] },
    { name: "IONOS", fact: "ionos.restoreCom", renewal: "ionos.restoreRenewal", covers: "Restore fee, ICANN fee included", sources: ["ionosPrices"] },
    { name: "iwantmyname", fact: "iwantmyname.restoreCom", renewal: "iwantmyname.restoreRenewal", covers: "Restore price list", sources: ["iwantmynameRestore"] },
    { name: "Name.com", fact: "namecom.restoreCom", renewal: "namecom.restoreRenewal", covers: "Redemption column of the price list", sources: ["namecomPricing", "namecomDocs"] },
    { name: "Namecheap", fact: "namecheap.redemptionPrice", renewal: "namecheap.restoreRenewal", covers: `Redemption price set upstream, plus a ${ctx.usd("namecheap.icannFee")} ICANN fee for gTLDs`, sources: ["namecheapGrace", "namecheapRedemptionFee"] },
    { name: "NameSilo", fact: "namesilo.restoreFee", renewal: "namesilo.restoreRenewal", covers: `Restoration fee on days ${ctx.range("namesilo.restorationDays")} after expiry; the fee "may or may not include a renewal year"`, sources: ["namesiloAuctionFaq", "namesiloExpiryProcess"] },
    { name: "NearlyFreeSpeech.NET", fact: "nfs.restoreCom", renewal: "nfs.restoreRenewal", covers: `Automated restore; ${ctx.usd("nfs.manualAssistFee")} more if manually assisted`, sources: ["nfsPrices"] },
    { name: "OVHcloud", fact: "ovh.restoreCom", renewal: "ovh.restoreRenewal", covers: "Restoration price on the .com page", sources: ["ovhCom"] },
    { name: "Porkbun", fact: "porkbun.redemptionFee", renewal: "porkbun.restoreRenewal", covers: "Redemption fee varies by registry", sources: ["porkbunExpiry"] },
    { name: "Squarespace", fact: "squarespace.restoreCom", renewal: "squarespace.restoreRenewal", covers: "One-time redemption fee for .com", sources: ["squarespaceRedemption"] },
    { name: "WordPress.com", fact: "wordpress.redemptionFee", renewal: "wordpress.restoreRenewal", covers: "Non-refundable redemption fee", sources: ["wordpressPricing"] },
  ];
  // Lowest/highest are computed over every provider in the data: a restore price
  // or renewal-inclusion fact added to the evidence without a row here fails the build.
  for (const [group, key] of [["comRestorePrice", "fact"], ["comRestoreRenewal", "renewal"]]) {
    const missing = groupFacts(group).filter((id) => !rows.some((row) => row[key] === id));
    if (missing.length) throw new Error(`restoreRows: no row for ${missing.join(", ")}`);
  }
  return rows;
}

function restoreSummary(ctx) {
  const rows = restoreRows(ctx);
  // Fees are compared as listed, with or without a renewal year; the renewal column says which.
  const stated = rows.filter((row) => typeof ctx.v(row.fact) === "number");
  const sorted = [...stated].sort((a, b) => ctx.v(a.fact) - ctx.v(b.fact));
  const low = ctx.v(sorted[0].fact);
  const high = ctx.v(sorted.at(-1).fact);
  return { rows, stated, min: sorted[0], max: sorted.at(-1), lows: stated.filter((row) => ctx.v(row.fact) === low), highs: stated.filter((row) => ctx.v(row.fact) === high) };
}

/** "renewal charged on top" when the registrar's page says so; "" when the page is silent or the renewal is included. */
function renewalNote(ctx, row) {
  const value = ctx.v(row.renewal);
  return typeof value === "string" && value.startsWith("No") ? "renewal charged on top" : typeof value === "string" && value.startsWith("Yes") ? "renewal year included" : "";
}

// Rule-based tags (new-sites/TAGS-SPEC.md): computed over every row, never placed by hand.
const RESTORE_TAG_RULES = [
  "Lowest restore fee (positive): the registrar's listed .com restore fee equals the lowest listed fee among the registrars in the table; every tie is tagged. Fees are compared as listed, with or without a renewal year.",
  "Highest restore fee (warning): the listed .com restore fee equals the highest listed fee among the registrars in the table, compared the same way.",
];
const GRACE_TAG_RULES = [
  "Longest grace (positive): the window the registrar states for renewing after expiry at the normal price, in days (a stated range counts at its lower end), equals the longest among the registrars in the table; every tie is tagged.",
  "Shortest grace (warning): the same window, counted the same way, equals the shortest among the registrars in the table.",
];

/** Restore-fee badges for the price cell (column 1) and the sentence under the table. */
function restoreTags(ctx) {
  const { lows, highs } = restoreSummary(ctx);
  const describe = (row) => {
    const note = renewalNote(ctx, row);
    return `${row.name} ${ctx.usd(row.fact)}${note ? ` (${note})` : ""}, checked ${ctx.fact(row.fact).checked}`;
  };
  return {
    badges: new Map([...lows.map((row) => [row.name, { col: 1, slug: "lowest-restore-fee", label: "lowest restore fee", kind: "positive" }]), ...highs.map((row) => [row.name, { col: 1, slug: "highest-restore-fee", label: "highest restore fee", kind: "warning" }])]),
    notes: [`Lowest restore fee: ${listNames(lows.map(describe))}.`, `Highest restore fee: ${listNames(highs.map(describe))}.`],
    rules: RESTORE_TAG_RULES,
  };
}

/**
 * Renewal windows after expiry that each registrar's own page states (gTLDs such as .com).
 * days = the window in days, a stated range counted at its lower end (the same rule as
 * dropcatchguide.com's timeline table), so every registrar is measured the same way.
 */
function graceWindows(ctx) {
  const rgp = ctx.v("icann.rgpDays");
  return [
    { name: "101domain", days: ctx.v("onezeroone.graceDays"), phrase: `${ctx.v("onezeroone.graceDays")} days`, cells: [`${ctx.v("onezeroone.graceDays")} days for most gTLDs, without extra fees`, BLANK, `A ${ctx.v("onezeroone.rgpDays")}-day Redemption Grace Period follows`], sources: ["onezeroOneRedemption"] },
    { name: "Cloudflare", days: ctx.v("cloudflare.graceDays"), phrase: `${ctx.v("cloudflare.graceDays")} days`, cells: [`${ctx.v("cloudflare.graceDays")} days for most TLDs`, `First ${ctx.v("cloudflare.resolvesDays")} days, then a suspension page`, `Redemption from day ${ctx.v("cloudflare.redemptionDays")[0]}`], sources: ["cloudflareFaq"] },
    { name: "DreamHost", days: ctx.v("dreamhost.graceDays"), phrase: `${ctx.v("dreamhost.graceDays")} days`, cells: [`${ctx.v("dreamhost.graceDays")} days after a missed renewal date`, BLANK, BLANK], sources: ["dreamhostGrace"] },
    { name: "Dynadot", days: ctx.v("dynadot.graceDaysCom"), phrase: `${ctx.v("dynadot.graceDaysCom")} days for .com`, cells: [`${ctx.v("dynadot.graceDaysCom")} days for .com (price list)`, BLANK, "Goes to expired auction once the grace period has passed"], sources: ["dynadotPrices", "dynadotExpiredAuction"] },
    { name: "GreenGeeks", days: ctx.v("greengeeks.graceDays"), phrase: `about ${ctx.v("greengeeks.graceDays")} days`, cells: [`About ${ctx.v("greengeeks.graceDays")} days at standard rates`, BLANK, ctx.v("greengeeks.auction")], sources: ["greengeeksExpired"] },
    { name: "Hostinger", days: ctx.v("hostinger.graceDays"), phrase: `${ctx.v("hostinger.graceDays")} days`, cells: [`${ctx.v("hostinger.graceDays")} days at the standard fee`, BLANK, `Redemption from day ${ctx.v("hostinger.redemptionDays")[0]} to day ${ctx.v("hostinger.redemptionDays")[1]}`], sources: ["hostingerErrp"] },
    { name: "Name.com", days: ctx.v("namecom.graceDays"), phrase: `up to about ${ctx.v("namecom.graceDays")} days for .com`, cells: [`Up to about ${ctx.v("namecom.graceDays")} days for many gTLDs, .com included`, BLANK, `Redemption days ${ctx.range("namecom.redemptionDays")}`], sources: ["namecomDocs"] },
    { name: "Namecheap", days: ctx.v("namecheap.graceDays"), phrase: `about ${ctx.v("namecheap.graceDays")} days`, cells: [`About ${ctx.v("namecheap.graceDays")} days at the regular rate (gTLDs)`, BLANK, "May be auctioned off after the grace period"], sources: ["namecheapGrace"] },
    { name: "NameSilo", days: ctx.v("namesilo.renewBeforeDay") - 1, phrase: `up to, but not including, day ${ctx.v("namesilo.renewBeforeDay")}`, cells: [`Up to, but not including, day ${ctx.v("namesilo.renewBeforeDay")}`, BLANK, `Auctioned from day ${ctx.v("namesilo.auctionDays")[0]}; renewing cancels the auction. Restoration period days ${ctx.range("namesilo.restorationDays")}`], sources: ["namesiloAuctionFaq", "namesiloExpiryProcess"] },
    { name: "NearlyFreeSpeech.NET", days: ctx.v("nfs.graceDays"), phrase: `typically ${ctx.v("nfs.graceDays")} days`, cells: [`Typically ${ctx.v("nfs.graceDays")} days`, BLANK, BLANK], sources: ["nfsDomainsGrace"] },
    { name: "Porkbun", days: ctx.v("porkbun.graceEndDays")[0], phrase: `ending ${ctx.range("porkbun.graceEndDays")} days after expiry`, cells: [`Ends ${ctx.range("porkbun.graceEndDays")} days after expiry, at the normal renewal price`, `First ${ctx.v("porkbun.workingDays")} days`, `No renewal once a bid is placed at the third-party auction (days ${ctx.range("porkbun.auctionDays")})`], sources: ["porkbunExpiry"] },
    { name: "Squarespace", days: ctx.v("squarespace.graceDays"), phrase: `${ctx.v("squarespace.graceDays")} days`, cells: [`${ctx.v("squarespace.graceDays")} days (Squarespace Domains LLC)`, BLANK, BLANK], sources: ["squarespaceGrace"] },
  ].map((row) => ({ ...row, rgp }));
}

function graceSummary(ctx) {
  const windows = graceWindows(ctx);
  const long = Math.max(...windows.map((row) => row.days));
  const short = Math.min(...windows.map((row) => row.days));
  return { windows, long, short, longs: windows.filter((row) => row.days === long), shorts: windows.filter((row) => row.days === short) };
}

/** Grace badges for the window cell (column 1) and the sentences under the table. */
function graceTags(ctx) {
  const { longs, shorts, long, short } = graceSummary(ctx);
  const describe = (row) => (row.phrase === `${row.days} days` ? row.name : `${row.name} (${row.phrase})`);
  const checked = (list) => list.flatMap((row) => row.sources.map((key) => SOURCES[key].checked)).sort().at(-1);
  return {
    badges: new Map([...longs.map((row) => [row.name, { col: 1, slug: "longest-grace", label: "longest grace", kind: "positive" }]), ...shorts.map((row) => [row.name, { col: 1, slug: "shortest-grace", label: "shortest grace", kind: "warning" }])]),
    notes: [`Longest window to renew after expiry, ${long} days: ${listNames(longs.map(describe))}, checked ${checked(longs)}.`, `Shortest window to renew after expiry, ${short} days: ${listNames(shorts.map(describe))}, checked ${checked(shorts)}.`],
    rules: GRACE_TAG_RULES,
  };
}

/** Attaches computed badges to table rows by registrar name. */
function withTags(rows, tags) {
  return rows.map((row) => (tags.badges.has(row.cells[0]) ? { ...row, tags: [tags.badges.get(row.cells[0])] } : row));
}

/**
 * The cross-site pointer to the full 21-registrar table, with its key numbers
 * read from the same evidence records (not copied from the other site).
 */
function timelineLink(ctx) {
  const { rows, min, max } = restoreSummary(ctx);
  const { longs, shorts, long, short } = graceSummary(ctx);
  return {
    text: `The ${rows.length}-registrar expiry timeline records put grace periods, redemption windows and .com restore fees side by side, each cell with the quote behind it: renewal windows after expiry run from about ${short} days (${listNames(shorts.map((row) => row.name))}) to ${long} (${listNames(longs.map((row) => row.name))}), and listed .com restore fees from ${ctx.usd(min.fact)} (${min.name}) to ${ctx.usd(max.fact)} (${max.name}).`,
    // No-links plan 2026-12-16: urlsnatcher merges into backorderguide/dropcatchguide later; until then the summary stays
    // as text with no link to the sister site.
    anchor: null,
    href: null,
    derived: [rows.length, long, short],
  };
}

function restoreTable(ctx) {
  const { rows } = restoreSummary(ctx);
  return {
    caption: ".com restore (redemption) price on each registrar's own price list or help page",
    columns: ["Registrar", ".com restore price", "Includes a renewal year?", "What the page says it covers"],
    rows: withTags(
      rows.map((row) => ({ cells: [row.name, ctx.cell(row.fact, usd), ctx.cell(row.renewal), row.covers], sources: row.sources })),
      restoreTags(ctx)
    ),
  };
}

/** catch.club's delivery terms from its how-it-works page (trustee period, then restrictions lift). */
function catchclubDelivery(ctx) {
  return `Held by catch.club as trustee for the first ${ctx.v("catchclub.trusteeDays")} days, then delivered to your account; all restrictions lift ${ctx.v("catchclub.restrictionsLiftDays")} days after delivery`;
}

const ANSWERS = [
  {
    slug: "cheapest-domain-restore-fee",
    question: "Who has the cheapest domain restore fee?",
    title: "Who Has the Cheapest Domain Restore Fee?",
    description: ".com restore (redemption) fees from 21 registrars' own price and help pages, with the lowest and highest listed amounts and whether renewal is extra.",
    related: ["domain-in-redemption-period", "how-registrars-handle-expired-domains", "get-expired-domain-back"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const { rows, stated, min, max } = restoreSummary(ctx);
      const tags = restoreTags(ctx);
      const included = rows.filter((row) => renewalNote(ctx, row) === "renewal year included");
      const minNote = renewalNote(ctx, min);
      const maxNote = renewalNote(ctx, max);
      const bothOnTop = minNote === "renewal charged on top" && maxNote === "renewal charged on top";
      const link = timelineLink(ctx);
      return {
        answer: (date) =>
          `As of ${date}, ${stated.length} of the ${rows.length} registrars checked publish a single .com restore price: ${min.name} is lowest at ${ctx.usd(min.fact)} and ${max.name} highest at ${ctx.usd(max.fact)}${bothOnTop ? ", both with the renewal charged on top" : ""}. ${listNames(included.map((row) => row.name))} state that their restore fee includes a renewal year.`,
        table: restoreTable(ctx),
        tagNotes: tags.notes,
        tagRules: tags.rules,
        crossLink: link,
        faqs: [
          {
            q: "Which registrar charges the lowest redemption fee?",
            a: `Of the registrars whose own pages state a single .com restore amount, ${min.name} lists the lowest, ${ctx.usd(min.fact)}, checked ${ctx.fact(min.fact).checked}${minNote ? `, with the ${minNote}` : ""}. Fees cover different things: Dynadot's ${ctx.usd("dynadot.restoreCom")} restore ${ctx.v("dynadot.restoreIncludesRenewal")}, and WordPress.com charges ${ctx.usd("wordpress.redemptionFee")} on top of the renewal price.`,
          },
          {
            q: "What is the domain redemption period and fee at different registrars?",
            a: `For .com and .net, Verisign states that deleted names can be restored within ${ctx.v("verisign.rgpDays")} days; Public Interest Registry gives .org the same ${ctx.v("pir.rgpDays")}-day Redemption Grace Period. The fee is each registrar's own: among the ${stated.length} that list one, it runs from ${ctx.usd(min.fact)} at ${min.name} to ${ctx.usd(max.fact)} at ${max.name}.`,
          },
          {
            q: "Do registrars have to publish their restore fee?",
            a: `Yes, for generic domains such as .com. ICANN's Expired Registration Recovery Policy requires registrars to make renewal, post-expiration renewal and redemption/restore fees available at the time of registration, clearly displayed on their website.`,
          },
          {
            q: "Can NameSilo restore a domain that another registrar deleted?",
            a: `No. A domain in redemption can only be restored at the registrar that deleted it, so NameSilo's fee applies only to names NameSilo deleted. Its restoration period runs days ${ctx.range("namesilo.restorationDays")} after expiry, and its auction FAQ says the fee "may or may not include a renewal year".`,
          },
        ],
        derived: [stated.length, rows.length, ...link.derived],
        extraFacts: ["verisign.rgpDays", "pir.rgpDays", "icann.feesDisplayed", "namesilo.restorationDays"],
      };
    },
  },
  {
    slug: "longest-domain-grace-period",
    question: "Which registrar has the longest grace period after expiry?",
    title: "Which Registrar Has the Longest Grace Period After Expiry?",
    linkOwner: true,
    description: "How long 12 registrars let you renew an expired .com at the normal price, from their own expiry pages, and why ICANN sets no single length.",
    related: ["how-registrars-handle-expired-domains", "get-expired-domain-back", "domain-about-to-expire"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const { windows, longs, shorts, long, short } = graceSummary(ctx);
      const tags = graceTags(ctx);
      const porkbun = windows.find((item) => item.name === "Porkbun");
      const atModal = windows.filter((item) => item.days === ctx.v("namecheap.graceDays"));
      ctx.v("porkbun.normalPrice");
      const link = timelineLink(ctx);
      return {
        answer: (date) =>
          `Checked ${date}: of ${windows.length} registrars that state a renewal window after expiry, ${listNames(longs.map((item) => item.name))} state the longest, ${long} days. Porkbun's ends ${ctx.range("porkbun.graceEndDays")} days after expiry, though a bid at its third-party auction (days ${ctx.range("porkbun.auctionDays")}) ends renewal sooner. Among them, ${listNames(shorts.map((item) => item.name))} states the shortest, ${shorts[0].phrase}.`,
        table: {
          caption: "Renewal window after expiry on each registrar's own expiry page (gTLDs such as .com)",
          columns: ["Registrar", "Renewal window after expiry", "Site keeps working", "What ends it"],
          rows: withTags(
            windows.map((item) => ({ cells: [item.name, ...item.cells], sources: item.sources })),
            tags
          ),
        },
        tagNotes: tags.notes,
        tagRules: tags.rules,
        crossLink: link,
        faqs: [
          {
            q: "Which registrar gives the most time to renew a domain after it expires?",
            a: `Of the ${windows.length} registrars checked, ${listNames(longs.map((item) => item.name))} state ${long} days after expiry. ${porkbun.name}'s window can run to day ${ctx.v("porkbun.graceEndDays")[1]}, but only while no one has bid on the name at its auction. ${atModal.length} of the ${windows.length} state about ${ctx.v("namecheap.graceDays")} days.`,
          },
          {
            q: "Does ICANN set the grace period?",
            a: `No. ICANN's ERRP lets registrars delete expired registrations at any time after expiry, subject to its notice and DNS rules, and ICANN describes an optional Auto Renew Grace Period of ${ctx.range("icann.autoRenewGraceDays")} days. The fixed part is the ${ctx.v("icann.rgpDays")}-day Redemption Grace Period after deletion.`,
          },
          {
            q: "Is the grace period different for .org domains?",
            a: `The registry side is similar. Public Interest Registry lists a ${ctx.range("pir.autoRenewGraceDays")} day Auto-Renew Grace Period for .org, then a ${ctx.v("pir.rgpDays")}-day Redemption Grace Period and a ${ctx.v("pir.pendingDeleteDays")}-day Pending Delete Period. How much of that window the owner gets to renew is set by the registrar.`,
          },
          {
            q: "Does NameSilo have the longest grace period?",
            a: `Not among these registrars. NameSilo lets the owner renew up to, but not including, day ${ctx.v("namesilo.renewBeforeDay")} after expiry, fewer days than the ${long} that ${listNames(longs.map((item) => item.name))} state. NameSilo also auctions expired names from day ${ctx.v("namesilo.auctionDays")[0]}, and its restoration period runs days ${ctx.range("namesilo.restorationDays")}.`,
          },
        ],
        derived: [windows.length, long, short, atModal.length, ...link.derived],
        extraFacts: ["icann.deleteAnyTime"],
      };
    },
  },
  {
    slug: "how-registrars-handle-expired-domains",
    question: "How do registrars differ on expired domain handling?",
    title: "How Do Registrars Differ on Expired Domain Handling?",
    description: "What five registrars do with an expired .com: how long it keeps working, whether it is auctioned before deletion, and what restoring it costs.",
    related: ["longest-domain-grace-period", "cheapest-domain-restore-fee", "expired-domain-auctions"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const rows = [
        { name: "Cloudflare", works: `First ${ctx.v("cloudflare.resolvesDays")} days, then a suspension page until day ${ctx.v("cloudflare.graceDays")}`, auction: ctx.cell("cloudflare.auction"), restore: ctx.cell("cloudflare.restoreFee", usd), fee: ctx.cell("cloudflare.restoreFee", usd), sources: ["cloudflareFaq", "cloudflarePricing"] },
        { name: "Dynadot", works: BLANK, auction: "Expired auction once the grace period has passed", restore: `${ctx.usd("dynadot.restoreCom")}, ${ctx.v("dynadot.restoreIncludesRenewal")}`, fee: ctx.usd("dynadot.restoreCom"), sources: ["dynadotExpiredAuction", "dynadotPrices", "dynadotRestore"] },
        { name: "Namecheap", works: BLANK, auction: "May be auctioned off after the grace period", restoreUnstated: ctx.v("namecheap.redemptionPrice") === NOT_VERIFIED, restore: ctx.v("namecheap.redemptionPrice") === NOT_VERIFIED ? `Plus a ${ctx.usd("namecheap.icannFee")} ICANN fee` : `${ctx.cell("namecheap.redemptionPrice", usd)}, plus a ${ctx.usd("namecheap.icannFee")} ICANN fee`, sources: ["namecheapGrace", "namecheapRedemptionFee"] },
        { name: "NameSilo", works: `No: ${ctx.v("namesilo.parkingDayOne")} of expiry`, auction: `Day ${ctx.v("namesilo.auctionDays")[0]} to day ${ctx.v("namesilo.auctionDays")[1]}; renewing before day ${ctx.v("namesilo.renewBeforeDay")} cancels it`, restore: ctx.cell("namesilo.restoreFee", usd), sources: ["namesiloAuctionFaq", "namesiloExpiryProcess"] },
        { name: "Porkbun", works: `First ${ctx.v("porkbun.workingDays")} days`, auction: `Third-party auction: queued about day ${ctx.v("porkbun.auctionQueueDay")}, listed days ${ctx.range("porkbun.auctionDays")}`, restore: ctx.cell("porkbun.redemptionFee", usd), sources: ["porkbunExpiry"] },
      ];
      const statesRestore = rows.filter((row) => row.restore !== NOT_VERIFIED && !row.restoreUnstated);
      if (statesRestore.some((row) => !row.fee)) throw new Error("how-registrars-handle-expired-domains: a listed restore price has no fee field");
      const link = timelineLink(ctx);
      return {
        answer: (date) =>
          `Checked ${date}, the ${rows.length} registrars differ on what ICANN leaves to them: how long an expired name keeps working (Porkbun ${ctx.v("porkbun.workingDays")} days, Cloudflare ${ctx.v("cloudflare.resolvesDays")}), whether it is auctioned before deletion (NameSilo from day ${ctx.v("namesilo.auctionDays")[0]}, Porkbun from about day ${ctx.v("porkbun.auctionQueueDay")}), and listed restore price (of these ${rows.length}, ${listNames(statesRestore.map((row) => `${row.name} ${row.fee}`))}).`,
        crossLink: link,
        table: {
          caption: "Expired .com handling on each registrar's own expiry, auction and price pages",
          columns: ["Registrar", "Site keeps working after expiry", "Auction before deletion", ".com restore price"],
          rows: rows.map((row) => ({ cells: [row.name, row.works, row.auction, row.restore], sources: row.sources })),
        },
        faqs: [
          {
            q: "What does ICANN require of every registrar when a domain expires?",
            a: `Under the ERRP, registrars send renewal notices about ${ctx.range("icann.noticeMonthBefore")} and ${ctx.range("icann.noticeWeekBefore")} days before expiry and one within ${ctx.v("icann.noticeAfterExpiry")} days after, interrupt DNS for at least the last ${ctx.v("icann.dnsInterruptDays")} days the name is renewable when deleting later, and let the owner redeem it during the ${ctx.v("icann.rgpDays")}-day Redemption Grace Period.`,
          },
          {
            q: "Can a registrar auction my expired domain?",
            a: `Several say they do. NameSilo auctions expired names from day ${ctx.v("namesilo.auctionDays")[0]}, Porkbun may submit them to third-party auction services about day ${ctx.v("porkbun.auctionQueueDay")}, and Dynadot and Namecheap auction names after their grace period. At NameSilo and Porkbun the owner can still renew until a stated cut-off.`,
          },
          {
            q: "When is an expired domain released to the public?",
            a: `After deletion, ${ctx.v("icann.rgpDays")} days of redemption and ${ctx.v("icann.pendingDeleteDays")} days of pending delete, so the day depends on when the registrar deletes it. Namecheap says generic domains are normally released ${ctx.range("namecheap.releaseDays")} days after expiry; Cloudflare's pending delete runs days ${ctx.range("cloudflare.pendingDeleteDays")}.`,
          },
          {
            q: "Can I renew an expired NameSilo domain after its auction starts?",
            a: `Not always. NameSilo auctions expired names from day ${ctx.v("namesilo.auctionDays")[0]} to day ${ctx.v("namesilo.auctionDays")[1]}, and for most domains the owner can renew only up to, but not including, day ${ctx.v("namesilo.renewBeforeDay")}; renewing before then cancels the auction. On days ${ctx.range("namesilo.standardRateDays")} the renewal is at standard rates: a .com renews at ${ctx.usd("namesilo.comRenew")} in NameSilo's price list (checked ${checkedOf(ctx, "namesilo.comRenew")}).`,
          },
        ],
        derived: [rows.length, ...link.derived],
        extraFacts: ["namecheap.mayAuction", "dynadot.auctionAfterGrace"],
      };
    },
  },
  {
    slug: "expired-domain-auctions",
    question: "Where can I buy expired domain names at auction?",
    title: "Where Can I Buy Expired Domain Names at Auction?",
    description: "Where expired domains are auctioned, from each service's own pages: registrar auctions before deletion and drop-catch auctions after it, with timing and costs.",
    linkOwner: true,
    related: ["pending-delete-domains", "closeout-domains", "how-registrars-handle-expired-domains"],
    build(ctx) {
      const rows = [
        { name: "catch.club (NameSilo)", when: `Private auction among catch.club backorder holders after a catch, typically ${ctx.range("catchclub.auctionDays")} days`, pays: `Starts at the ${ctx.v("catchclub.auctionStart")}`, delivery: catchclubDelivery(ctx), sources: ["catchclubResolved", "catchclubHiw"] },
        { name: "DropCatch", when: `Public auction when more than one backorder was placed on a name it caught, open ${ctx.range("dropcatch.auctionDays")} days`, pays: `The ${ctx.v("dropcatch.proxy")}; ${ctx.v("dropcatch.payDays")} days to pay`, delivery: BLANK, sources: ["dropcatchAuctions"] },
        { name: "Dynadot", when: `Expired auctions after the grace period: ${ctx.v("dynadot.expiredAuctionDays")} days (Dynadot), ${ctx.range("dynadot.partnerAuctionDays")} days (partner)`, pays: `The ${ctx.v("dynadot.expiredWinnerPays")} within ${ctx.v("dynadot.expiredPayHours")} hours; ${ctx.usd("dynadot.expiredMinSpend")} account spending first`, delivery: `Names that get no bids and go to closeout carry a ${ctx.v("dynadot.closeoutLockDays")}-day lock`, sources: ["dynadotExpiredAuction", "dynadotCloseout"] },
        { name: "GoDaddy Auctions", fact: "godaddy.auctionTerms", when: ctx.cell("godaddy.auctionTerms"), pays: BLANK, delivery: BLANK, sources: ["godaddyAuctionsHelp"] },
        { name: "NameJet", fact: "namejet.terms", when: ctx.cell("namejet.terms"), pays: BLANK, delivery: BLANK, sources: ["namejetHome"] },
        { name: "NameSilo", when: `Day ${ctx.v("namesilo.auctionDays")[0]} to day ${ctx.v("namesilo.auctionDays")[1]} after expiry; ${ctx.v("namesilo.renewCancelsAuction")} (before day ${ctx.v("namesilo.renewBeforeDay")})`, pays: `The ${ctx.v("namesilo.winnerPays")}`, delivery: `Moved to your account, ${ctx.v("namesilo.creationDateKept")}`, sources: ["namesiloAuctionFaq"] },
        { name: "Porkbun", when: `Sent to a third-party auction service, days ${ctx.range("porkbun.auctionDays")} after expiry (service not named)`, pays: BLANK, delivery: BLANK, sources: ["porkbunExpiry"] },
        { name: "SnapNames", fact: "snapnames.terms", when: ctx.cell("snapnames.terms"), pays: BLANK, delivery: BLANK, sources: ["snapnamesFaq"] },
      ];
      const date = checkedOf(ctx, "namesilo.auctionDays");
      // Services are named in the table's alphabetical order, NameSilo's own included.
      return {
        answer: `Checked ${date}: registrars auction expired names before deletion and drop-catch services auction names they caught. catch.club holds private auctions, typically for ${ctx.range("catchclub.auctionDays")} days, DropCatch public ones for ${ctx.range("dropcatch.auctionDays")}, Dynadot its own for ${ctx.v("dynadot.expiredAuctionDays")}, and NameSilo from day ${ctx.v("namesilo.auctionDays")[0]} to ${ctx.v("namesilo.auctionDays")[1]}, cancelled if the owner renews before day ${ctx.v("namesilo.renewBeforeDay")}.`,
        table: {
          caption: "Expired-domain auctions: when each runs, what the winner pays and when the name is fully theirs, from each service's own pages",
          columns: ["Where", "When it runs", "What the winner pays", "Delivery or lock after the win"],
          rows: rows.map((row) => ({ cells: [row.name, row.when, row.pays, row.delivery], sources: row.sources })),
        },
        faqs: [
          {
            q: "Can the owner still renew a domain while it is at auction?",
            a: `At some registrars, yes. NameSilo lets the original owner renew up to, but not including, day ${ctx.v("namesilo.renewBeforeDay")}, which cancels the auction; Porkbun allows renewal during its third-party auction only until the name receives a bid. A bid is therefore never a guarantee of getting the name.`,
          },
          {
            q: "Do I pay more than my winning bid?",
            a: `Usually. NameSilo charges the ${ctx.v("namesilo.winnerPays")}, and Dynadot the ${ctx.v("dynadot.expiredWinnerPays")}, due within ${ctx.v("dynadot.expiredPayHours")} hours. In DropCatch's auctions, which use proxy bids, the winner pays the ${ctx.v("dropcatch.proxy")}, not the full maximum bid.`,
          },
          {
            q: "Does a domain bought at an expired auction keep its age?",
            a: `At NameSilo, yes: the domain moves to the winner's account with its ${ctx.v("namesilo.creationDateKept")}. A name caught after it drops, as at DropCatch or catch.club, is a new registration. The other services' pages read for this answer do not say.`,
          },
          {
            q: "Is NameSilo's auction the only place to look?",
            a: `No. Each registrar sells the names that expire in its own accounts, so a name registered at Dynadot or Porkbun will not appear in NameSilo's auctions. Look up the domain's registrar in ICANN Lookup first, then check that registrar's auction or the partner it uses.`,
          },
        ],
        derived: [],
        extraFacts: ["icann.lookupRegistrar", "icann.deleteAnyTime"],
      };
    },
  },
  {
    slug: "pending-delete-domains",
    question: "Where can I buy domains that are pending delete?",
    title: "Where Can I Buy Domains That Are Pending Delete?",
    description: "A pendingDelete domain cannot be bought or restored, only caught at the drop. Backorder services' prices and terms from their own pages, checked 2026-12-09.",
    linkOwner: true,
    related: ["expired-domain-auctions", "closeout-domains", "how-registrars-handle-expired-domains"],
    build(ctx) {
      const yes = (id) => (ctx.v(id) === true ? "✓" : ctx.cell(id));
      const rows = [
        { name: "catch.club (NameSilo)", price: `${ctx.v("catchclub.commission")}% commission plus registration cost`, onCatch: yes("catchclub.chargeOnCatch"), several: `Private auction among catch.club backorder holders, typically ${ctx.range("catchclub.auctionDays")} days`, delivery: catchclubDelivery(ctx), sources: ["catchclubResolved", "catchclubHiw"] },
        { name: "DropCatch", price: ctx.cell("dropcatch.price"), onCatch: yes("dropcatch.placeFree"), several: `Public auction, ${ctx.range("dropcatch.auctionDays")} days`, delivery: BLANK, sources: ["dropcatchBackorders", "dropcatchAuctions"] },
        { name: "Dynadot", price: ctx.cell("dynadot.backorderPrice"), onCatch: ctx.cell("dynadot.backorderChargeOnCatch"), several: `Public backorder auction, ${ctx.range("dynadot.backorderAuctionDays")} days`, delivery: BLANK, sources: ["dynadotBackorderService", "dynadotBackorderAuction"] },
        { name: "GoDaddy", price: `✗ No new backorders since ${ctx.v("godaddy.backordersEnded")}`, onCatch: "✗", several: "✗", delivery: "✗", sources: ["godaddyBackorderEnd"] },
        { name: "NameJet", fact: "namejet.terms", price: ctx.cell("namejet.terms"), onCatch: BLANK, several: BLANK, delivery: BLANK, sources: ["namejetHome"] },
        { name: "Park.io", price: `${ctx.usd("parkio.price")} per backordered domain (ccTLDs and a few others; no .com)`, onCatch: yes("parkio.chargeOnCatch"), several: "Auction when more than one person is interested", delivery: BLANK, sources: ["parkioPricing", "parkioHome"] },
        { name: "SnapNames", fact: "snapnames.terms", price: ctx.cell("snapnames.terms"), onCatch: BLANK, several: BLANK, delivery: BLANK, sources: ["snapnamesFaq"] },
      ];
      ctx.v("parkio.multipleAuction");
      const payOnCatch = rows.filter((row) => row.onCatch === "✓").map((row) => row.name.replace(" (NameSilo)", ""));
      const date = checkedOf(ctx, "parkio.price");
      return {
        answer: `A pendingDelete domain cannot be bought or restored: it is released ${ctx.v("icann.pendingDeleteDays")} days after redemption ends, and backorder services try to register it at that moment. Checked ${date}: Park.io lists ${ctx.usd("parkio.price")} per caught domain, catch.club a ${ctx.v("catchclub.commission")}% commission plus registration, and DropCatch charges only on a catch.`,
        table: {
          caption: "Backorder services for pending-delete domains, from each service's own pages",
          columns: ["Service", "Price", "Charged only on a catch", "If several people backorder it", "Delivery or lock after catch"],
          rows: rows.map((row) => ({ cells: [row.name, row.price, row.onCatch, row.several, row.delivery], sources: row.sources })),
        },
        faqs: [
          {
            q: "What domain backorder services are there?",
            a: `Of the ${rows.length} services checked on ${date}, ${listNames(payOnCatch)} state that you pay only if they catch the domain. GoDaddy stopped taking new backorders on ${ctx.v("godaddy.backordersEnded")}.`,
          },
          {
            q: "Can I buy a pendingDelete domain from its owner or registrar?",
            a: `No. ICANN's renewal FAQ says that after ${ctx.v("icann.rgpDays")} days of redemption the name sits in PendingDelete for ${ctx.v("icann.pendingDeleteDays")} days and is then released first come, first served. Earlier, while the name is still in the registrar's renewal window, some registrars sell it in an expired-domain auction instead.`,
          },
          {
            q: "Does Park.io catch .com domains?",
            a: `Not on the evidence checked. Park.io's home page lists ${ctx.v("parkio.extensions")} as available extensions; .com is not among them. For a .com, catch.club's page states .com support.`,
          },
          {
            q: "Is catch.club, NameSilo's backorder service, sure to catch the domain?",
            a: `No. NameSilo's own explainer says no service catches ${ctx.v("catchclub.noGuarantee")}% of requested domains because several services attempt the same drop at once. If a competitor catches it first or the owner renews it, catch.club users are not charged, but they do not get the name.`,
          },
        ],
        derived: [rows.length],
        extraFacts: ["catchclub.extensions", "dropcatch.placeFree"],
      };
    },
  },
  {
    slug: "closeout-domains",
    question: "What is a closeout domain and where do I find them?",
    title: "What Is a Closeout Domain and Where Do I Find Them?",
    description: "A closeout is an expired domain that got no auction bids, sold at a fixed price. Dynadot's closeout prices and rules, from its own pages.",
    related: ["expired-domain-auctions", "pending-delete-domains", "how-registrars-handle-expired-domains"],
    build(ctx) {
      const [day1, day2, day3] = ctx.v("dynadot.closeoutPrices");
      const date = checkedOf(ctx, "dynadot.closeoutPrices");
      return {
        answer: `A closeout is an expired domain that got no bids in the registrar's expired auction and is then sold at a fixed price. Dynadot, checked ${date}, lists closeouts for ${ctx.v("dynadot.closeoutHours")} hours at ${usd(day1)}, ${usd(day2)} and then ${usd(day3)} plus the renewal fee, first come first served, with a ${ctx.v("dynadot.closeoutLockDays")}-day lock.`,
        table: {
          caption: "Closeout programs on each registrar's own pages",
          columns: ["Where", "Price", "How long it is listed", "Rules"],
          rows: [
            { cells: ["Dynadot Expired Closeout", `${usd(day1)}, then ${usd(day2)}, then ${usd(day3)}: ${ctx.v("dynadot.closeoutPlusRenewal")}`, `${ctx.v("dynadot.closeoutHours")} hours; the price drops each day`, `${ctx.v("dynadot.closeoutFirstCome")}; ${ctx.v("dynadot.closeoutLockDays")}-day lock`], sources: ["dynadotCloseout", "dynadotCloseoutMarket"] },
            { cells: ["GoDaddy Auctions", ctx.cell("godaddy.auctionTerms"), BLANK, BLANK], sources: ["godaddyAuctionsHelp"] },
          ],
        },
        faqs: [
          {
            q: "Where do I find closeout domains?",
            a: `On the registrar that ran the expired auction. Dynadot lists them on its Expired Closeout page after its expired auctions end without bids; each listing lasts ${ctx.v("dynadot.closeoutHours")} hours.`,
          },
          {
            q: "Is a closeout cheaper than the expired auction?",
            a: `It is fixed rather than bid. At Dynadot the closeout price is ${usd(day1)}, ${usd(day2)} or ${usd(day3)} depending on the day, plus renewal, whereas an expired-auction winner pays the ${ctx.v("dynadot.expiredWinnerPays")}. A name only reaches closeout if its expired auction received no bids.`,
          },
          {
            q: "Can I move a closeout domain to another registrar straight away?",
            a: `Not at first. Dynadot states that a closeout domain has a ${ctx.v("dynadot.closeoutLockDays")}-day lock, so plan any move to another registrar for after it ends, and check the domain's status in ICANN Lookup before you start a transfer.`,
          },
          {
            q: "Is a NameSilo expired-domain auction a fixed-price closeout?",
            a: `No. NameSilo's expired-domain auction FAQ, read on ${checkedOf(ctx, "namesilo.auctionDays")}, describes auctions from day ${ctx.v("namesilo.auctionDays")[0]} to day ${ctx.v("namesilo.auctionDays")[1]} after expiry in which the winner pays the ${ctx.v("namesilo.winnerPays")}, so the price is set by bidding, as in Dynadot's expired auction rather than its closeout.`,
          },
        ],
        derived: [],
        extraFacts: [],
      };
    },
  },
  {
    slug: "get-expired-domain-back",
    question: "My domain is expired and I want it back. Which registrar can help?",
    title: "My Domain Expired. Which Registrar Can Help Get It Back?",
    description: "Only the registrar holding an expired domain can renew or restore it. The stages, who can act at each and for how long, from ICANN's rules.",
    related: ["domain-in-redemption-period", "longest-domain-grace-period", "cheapest-domain-restore-fee"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const date = checkedOf(ctx, "icann.rgpDays");
      const link = timelineLink(ctx);
      const { windows, longs, shorts, long, short } = graceSummary(ctx);
      const { rows: restoreList, min, max } = restoreSummary(ctx);
      return {
        answer: (checked) =>
          `Checked ${checked}: only the registrar the domain is registered with can renew or restore it, so find it in ICANN Lookup first. Under ICANN's rules, renewal stays possible for a registrar-set window after expiry; after deletion there are ${ctx.v("icann.rgpDays")} days of redemption at that registrar, usually for a fee, then ${ctx.v("icann.pendingDeleteDays")} days of pending delete.`,
        table: {
          caption: "Getting an expired generic domain (.com, .net, .org) back, stage by stage, under ICANN policy",
          columns: ["Stage", "Who can get it back", "How long"],
          rows: [
            { cells: ["Renewal window after expiry", "The owner, by renewing at the current registrar", `Set by the registrar; ICANN describes an optional Auto Renew Grace Period of ${ctx.range("icann.autoRenewGraceDays")} days`], sources: ["icannAboutErrp", "icannErrp"] },
            { cells: ["DNS interrupted before deletion", "The owner, by renewing", `At least the last ${ctx.v("icann.dnsInterruptDays")} days the name is renewable, if deleted ${ctx.v("icann.dnsInterruptDays")} or more days after expiry`], sources: ["icannErrp"] },
            { cells: ["Redemption Grace Period", "The previous registrant, through the registrar that deleted it", `${ctx.v("icann.rgpDays")} days; ${ctx.v("icann.rgpBlocks")}`], sources: ["icannErrp"] },
            { cells: ["Pending delete", "Nobody", `${ctx.v("icann.pendingDeleteDays")} days`], sources: ["icannExpiryFaq"] },
            { cells: ["Released", "Anyone, first come, first served", "Until someone registers it"], sources: ["icannExpiryFaq"] },
          ],
        },
        crossLink: link,
        faqs: [
          {
            q: "How long do registrars give me to renew after my domain expires?",
            a: `It depends on the registrar. Of the ${windows.length} that state a window, ${listNames(longs.map((item) => item.name))} give ${long} days and ${listNames(shorts.map((item) => item.name))} up to about ${short} for .com. Once it is deleted, restoring a .com costs from ${ctx.usd(min.fact)} at ${min.name} to ${ctx.usd(max.fact)} at ${max.name} among the ${restoreList.length} registrars compared.`,
          },
          {
            q: "My domain expired while the registrar's email went to spam. What can I do?",
            a: `Contact the registrar at once while the name is renewable or in its ${ctx.v("icann.rgpDays")}-day redemption period. Registrars must send notices about ${ctx.range("icann.noticeMonthBefore")} and ${ctx.range("icann.noticeWeekBefore")} days before expiry and within ${ctx.v("icann.noticeAfterExpiry")} days after; if they sent none, ICANN takes a Domain Renewal Complaint.`,
          },
          {
            q: "Can another registrar recover it for me?",
            a: `Not while it is in redemption: the registry blocks transfers then, and ICANN's FAQ says the current registrar must restore the name before it can be transferred, which may cost a redemption fee. Before deletion, ICANN says you have the right to transfer an expired domain unless a previous period is unpaid.`,
          },
          {
            q: "How do I find which registrar has my domain?",
            a: `Search the domain in ICANN Lookup. ICANN's transfer FAQ says the Registrar field in the result shows who your registrar is. That registrar, or the reseller you bought through, is the one that can renew or restore the name.`,
          },
          {
            q: "Can URL Snatcher or NameSilo get back a domain registered elsewhere?",
            a: `No. Only the registrar the domain is registered with can renew or restore it. URL Snatcher, which NameSilo runs, has no access to other registrars' accounts. NameSilo renews or transfers an expired domain at its standard price through day ${ctx.v("namesilo.standardRateDays")[1]}; Porkbun's grace period runs to day ${ctx.range("porkbun.graceEndDays")}.`,
          },
        ],
        derived: [windows.length, ...link.derived],
        extraFacts: ["icann.renewalComplaint", "icann.transferExpired", "icann.redemptionRestoreFirst", "icann.lookupRegistrar"],
      };
    },
  },
  {
    slug: "domain-in-redemption-period",
    question: "My domain is in redemption period. Which registrar can help?",
    title: "My Domain Is in Redemption. Which Registrar Can Help?",
    description: "Only the registrar that deleted a domain can restore it during the 30-day Redemption Grace Period. Registry periods and .com restore prices, checked 2026-12-09.",
    related: ["cheapest-domain-restore-fee", "get-expired-domain-back", "domain-transfer-stuck"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const { min, max } = restoreSummary(ctx);
      const date = checkedOf(ctx, "icann.rgpDays");
      const link = timelineLink(ctx);
      return {
        answer: (checked) =>
          `Checked ${checked}: only the registrar that deleted the domain can restore it. ICANN's ERRP gives the previous registrant ${ctx.v("icann.rgpDays")} days after deletion to redeem it there, while the registry disables DNS and blocks transfers. Among registrars that publish a .com restore price, it runs from ${ctx.usd(min.fact)} at ${min.name} to ${ctx.usd(max.fact)} at ${max.name}.`,
        table: {
          caption: "Redemption period by registry, from ICANN and the registries' own pages",
          columns: ["Registry or policy", "Redemption period", "After it"],
          rows: [
            { cells: ["ICANN ERRP (all gTLDs except sponsored ones)", `${ctx.v("icann.rgpDays")} days after deletion, restorable only through the registrar that deleted it`, `PendingDelete for ${ctx.v("icann.pendingDeleteDays")} days, then released`], sources: ["icannErrp", "icannExpiryFaq"] },
            { cells: [".com and .net (Verisign)", `Restorable within ${ctx.v("verisign.rgpDays")} days of deletion`, BLANK], sources: ["verisignRegistrar"] },
            { cells: [".org (Public Interest Registry)", `${ctx.v("pir.rgpDays")}-day Redemption Grace Period`, `${ctx.v("pir.pendingDeleteDays")}-day Pending Delete Period`], sources: ["pirFaq"] },
            { cells: ["Cloudflare (registrar)", `Days ${ctx.range("cloudflare.redemptionDays")} after expiry`, `Pending delete days ${ctx.range("cloudflare.pendingDeleteDays")}; no restore`], sources: ["cloudflareFaq"] },
            { cells: ["Hostinger (registrar)", `Day ${ctx.v("hostinger.redemptionDays")[0]} to day ${ctx.v("hostinger.redemptionDays")[1]} after expiry`, BLANK], sources: ["hostingerErrp"] },
            { cells: ["Name.com (registrar)", `Days ${ctx.range("namecom.redemptionDays")} after expiry`, BLANK], sources: ["namecomDocs"] },
            { cells: ["NameSilo (registrar)", `Restoration period, days ${ctx.range("namesilo.restorationDays")} after expiry`, BLANK], sources: ["namesiloExpiryProcess"] },
          ],
        },
        crossLink: link,
        faqs: [
          {
            q: "Can I move a domain in redemption to another registrar?",
            a: `No. During the Redemption Grace Period the registry must prohibit transfers, and ICANN's renewal FAQ says the current registrar must restore the name before it can be transferred, which may cost a redemption fee. You can transfer it after the restore, subject to the usual transfer rules.`,
          },
          {
            q: "What if my registrar will not let me redeem the domain?",
            a: `ICANN's ERRP says registrars must permit the registrant at expiration to redeem a deleted registration during the Redemption Grace Period. If a registrar refuses, ICANN accepts a Domain Renewal Complaint and asks for ${ctx.range("icann.renewalComplaintResponseDays")} business days to respond. ICANN has no contractual authority over ccTLDs.`,
          },
          {
            q: "How much does it cost to get a domain out of redemption?",
            a: `It is the registrar's restore price. For .com, ${min.name} lists ${ctx.usd(min.fact)} and ${max.name} ${ctx.usd(max.fact)}, the lowest and highest single amounts among the registrars checked. The full table is on the restore-fee answer.`,
          },
          {
            q: "Can I restore a domain at NameSilo for a lower fee?",
            a: `No, unless NameSilo is the registrar that deleted it: a domain in redemption can only be restored at that registrar, so another registrar's price does not apply to it. NameSilo's restoration period runs days ${ctx.range("namesilo.restorationDays")} after expiry.`,
          },
        ],
        derived: [...link.derived],
        extraFacts: ["icann.mustPermitRedeem", "icann.redemptionRestoreFirst", "icann.renewalComplaint", "icann.noCcTldAuthority", "cloudflare.restoreFee", "namecheap.redemptionPrice", "namesilo.restoreFee", "porkbun.redemptionFee"],
      };
    },
  },
  {
    slug: "domain-about-to-expire",
    question: "My domain is about to expire. Which registrar can help?",
    title: "My Domain Is About to Expire. Which Registrar Can Help?",
    description: "Renew at your current registrar or transfer before the lapse. ICANN's notice, transfer and fee rules for a domain close to expiry, checked 2026-12-09.",
    related: ["longest-domain-grace-period", "get-expired-domain-back", "domain-transfer-stuck"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const date = checkedOf(ctx, "icann.transferExpired");
      const link = timelineLink(ctx);
      return {
        answer: (checked) =>
          `Checked ${checked}: your current registrar renews it, and you can also move it. ICANN's renewal FAQ says registrars may not deny a transfer because a domain expired, unless a previous period is unpaid. Registrars must send reminders about ${ctx.range("icann.noticeMonthBefore")} and ${ctx.range("icann.noticeWeekBefore")} days before expiry, and must release the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days.`,
        table: {
          caption: "What ICANN's policies require around a gTLD domain's expiry date",
          columns: ["What", "Rule"],
          rows: [
            { cells: ["First renewal reminder", `About one month before expiry (${ctx.range("icann.noticeMonthBefore")} days)`], sources: ["icannErrp"] },
            { cells: ["Second renewal reminder", `About one week before expiry (${ctx.range("icann.noticeWeekBefore")} days)`], sources: ["icannErrp"] },
            { cells: ["Notice after expiry", `Within ${ctx.v("icann.noticeAfterExpiry")} days, with renewal instructions`], sources: ["icannErrp"] },
            { cells: ["Fees you can check now", `Registrars must display renewal, post-expiration renewal and redemption/restore fees on their website`], sources: ["icannErrp"] },
            { cells: ["Transfer before or after expiry", `Allowed unless a previous period is unpaid; AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days; a registrar may refuse within ${ctx.v("transfer.newRegistrationDays")} days of creation or of a previous transfer`], sources: ["icannExpiryFaq", "icannTransferPolicy"] },
            { cells: ["Once it is deleted", `Transfers blocked; ${ctx.v("icann.rgpDays")} days of redemption at the deleting registrar`], sources: ["icannErrp"] },
          ],
        },
        crossLink: link,
        faqs: [
          {
            q: "How long do I have after the expiry date?",
            a: `It depends on the registrar. ICANN describes an optional Auto Renew Grace Period of ${ctx.range("icann.autoRenewGraceDays")} days and lets registrars delete expired names at any time after expiry, within its rules. The grace-period answer compares ${graceSummary(ctx).windows.length} registrars' stated windows; renewing before the expiry date avoids the question.`,
          },
          {
            q: "Can I transfer a domain that expires next week?",
            a: `Usually yes. The current registrar must give you the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days if you cannot generate it yourself. It may refuse if the domain was registered or transferred within the last ${ctx.v("transfer.afterTransferDays")} days, or if a previous period is unpaid.`,
          },
          {
            q: "What fees should I check before it lapses?",
            a: `ICANN's ERRP requires registrars to make their renewal fee, any different post-expiration renewal fee and their redemption or restore fee available on their website. The restore fee matters most: for .com it ranges widely between registrars, as the restore-fee answer shows.`,
          },
          {
            q: "Should I move the domain to NameSilo before it expires?",
            a: `Not necessarily. Renewing at the current registrar is the simplest way to keep the name; a move is worth it only if that registrar's renewal or restore terms are worse for you. Compare the restore fee in your account first.`,
          },
        ],
        derived: [graceSummary(ctx).windows.length, ...link.derived],
        extraFacts: ["icann.feesDisplayed", "icann.deleteAnyTime", "transfer.afterTransferDays", "transfer.unpaidPrevious", "icann.rgpBlocks", "namesilo.restoreFee"],
      };
    },
  },
  {
    slug: "domain-hijacked",
    question: "My domain is hijacked. Which registrar can help?",
    title: "My Domain Was Hijacked. Which Registrar Can Help?",
    description: "Who to contact when a domain is transferred or changed without consent, and what ICANN's Transfer Policy and dispute rules let registrars do, checked 2026-12-09.",
    related: ["domain-transfer-stuck", "domain-in-someone-elses-account", "get-expired-domain-back"],
    build(ctx) {
      const date = checkedOf(ctx, "transferInfo.unauthorized");
      return {
        answer: `Contact the registrar the domain was registered with before the change, immediately. ICANN's guidance, checked ${date}, says to contact that registrar, which can ask the gaining registrar for the transfer authorization form; failure to produce it is grounds for reversal. Registrars, not registrants, file Transfer Dispute Resolution Policy complaints, within ${ctx.v("tdrp.filingMonths")} months of the alleged violation.`,
        table: {
          caption: "Recovering a hijacked gTLD domain: the steps ICANN's rules describe",
          columns: ["Step", "What ICANN's rules say"],
          rows: [
            { cells: ["Find the registrar of record", "Search the domain in ICANN Lookup; the Registrar field shows the registrar"], sources: ["icannNameHolderFaq", "icannLookup"] },
            { cells: ["Contact the original registrar", "Contact it immediately if the domain was transferred, or account details changed, without your consent"], sources: ["icannTransferInfo", "icannHijackBlog"] },
            { cells: ["Ask for the authorization form", `The gaining registrar must supply the transfer authorization to the losing registrar within ${ctx.v("transfer.foaCopyDays")} calendar days of a request; failing to produce it is grounds for reversal`], sources: ["icannTransferPolicy", "icannHijackBlog"] },
            { cells: ["Registrar dispute", `Either registrar may file under the TDRP, no later than ${ctx.v("tdrp.filingMonths")} months after the alleged violation`], sources: ["icannTdrp"] },
            { cells: ["Reversal at the registry", `The registry must undo a transfer within ${ctx.v("transfer.undoDays")} calendar days of receiving a qualifying notice, such as a dispute decision`], sources: ["icannTransferPolicy"] },
            { cells: ["If a registrar ignores the Transfer Policy", "File a transfer complaint with ICANN Contractual Compliance (gTLDs only; ICANN has no authority over ccTLDs)"], sources: ["icannNameHolderFaq", "icannComplaint"] },
          ],
        },
        faqs: [
          {
            q: "Can ICANN give my hijacked domain back?",
            a: `ICANN's complaint process covers registrars and registries that break their agreements or policies such as the Transfer Policy, and it has no contractual authority over country-code domains like .us or .eu. Getting the name back runs through the registrars involved and, if they disagree, the TDRP.`,
          },
          {
            q: "How do I show the domain was mine?",
            a: `ICANN suggests registering with an email address that is not on the domain itself: if a hijacker changes the registration data, that address is evidence to the registrar that you were the registered holder. Keep invoices and account records with it.`,
          },
          {
            q: "How long do registrars have to start a transfer dispute?",
            a: `Under the TDRP, a dispute must be filed no later than ${ctx.v("tdrp.filingMonths")} months after the alleged violation of the Transfer Policy, and only a gaining or losing registrar can file it. Contacting your registrar quickly matters because ICANN warns a hijacked name may be transferred again and again.`,
          },
          {
            q: "Can URL Snatcher or NameSilo recover a domain hijacked at another registrar?",
            a: `No. Only the registrars involved in the transfer can act on it, through their own processes or the TDRP. URL Snatcher, which NameSilo runs, has no role in another registrar's dispute; if the domain was registered at NameSilo, NameSilo is the registrar to contact.`,
          },
        ],
        derived: [],
        extraFacts: ["hijack.actNow", "hijack.foa", "hijack.separateEmail", "tdrp.whoFiles", "icann.transferComplaint", "icann.noCcTldAuthority", "icann.lookupRegistrar"],
      };
    },
  },
  {
    slug: "domain-transfer-stuck",
    question: "My domain is stuck in transfer. Which registrar can help?",
    title: "My Domain Is Stuck in Transfer. Which Registrar Can Help?",
    description: "Why a domain transfer stops and who can fix it: the reasons ICANN's Transfer Policy lets a registrar refuse, and the ones it does not, checked 2026-12-09.",
    related: ["domain-hijacked", "domain-in-someone-elses-account", "domain-about-to-expire"],
    modified: TIMELINE_UPDATE,
    build(ctx) {
      const date = checkedOf(ctx, "transfer.registryCompleteDays");
      const link = timelineLink(ctx);
      return {
        answer: (checked) =>
          `Checked ${checked}: start with the registrar you are moving to, since ICANN tells registrants to contact the gaining registrar when a transfer is denied. Under the Transfer Policy, the current registrar must release the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days, and the registry completes the transfer after ${ctx.v("transfer.registryCompleteDays")} days unless refused for a listed reason, such as a ${ctx.v("transfer.newRegistrationDays")}-day lock.`,
        table: {
          caption: "Why a gTLD transfer stops, and whether ICANN's Transfer Policy lets the current registrar refuse",
          columns: ["Reason", "Can the current registrar refuse?"],
          rows: [
            { cells: [`Within ${ctx.v("transfer.newRegistrationDays")} days of registration`, "May refuse"], sources: ["icannTransferPolicy"] },
            { cells: [`Within ${ctx.v("transfer.afterTransferDays")} days after a previous transfer`, "May refuse"], sources: ["icannTransferPolicy"] },
            { cells: [`${ctx.v("transfer.changeOfRegistrantLockDays")}-day lock after a change of registrant (unless you opted out)`, "Must refuse"], sources: ["icannTransferPolicy"] },
            { cells: ["Domain in the Redemption Grace Period", "Transfers are blocked; it must be restored first"], sources: ["icannErrp", "icannExpiryFaq"] },
            { cells: ["Unpaid previous registration period", "May refuse, after putting the domain on Registrar Hold"], sources: ["icannTransferPolicy"] },
            { cells: ["Evidence of fraud, or a reasonable dispute over the registrant's identity", "May refuse"], sources: ["icannTransferPolicy"] },
            { cells: ["Registrar lock that you had a reasonable way to remove", "May not refuse for the lock alone"], sources: ["icannTransferPolicy"] },
            { cells: ["No response from the registrant", "May not refuse"], sources: ["icannTransferPolicy"] },
            { cells: ["Payment dispute with the registrar", "Must not withhold the AuthInfo code for that reason alone"], sources: ["icannTransferPolicy"] },
          ],
        },
        crossLink: { ...link, text: `If the transfer stopped because the domain expired or went into redemption, the registrar holding it decides the deadline and the restore price. ${link.text}` },
        faqs: [
          {
            q: "How long should a domain transfer take?",
            a: `Once the gaining registrar submits it, the registry completes the transfer unless the current registrar refuses it within ${ctx.v("transfer.registryCompleteDays")} calendar days. Before that, the current registrar must give you the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days of your request if you cannot generate it in your account.`,
          },
          {
            q: "My registrar will not give me the transfer code. What can I do?",
            a: `Ask in writing and note the date: the code is due within ${ctx.v("transfer.authInfoDays")} calendar days, the process may not be harder than changing your contact details, and a payment dispute alone is no reason to withhold it. If the registrar still refuses, ICANN accepts a formal Transfer Complaint.`,
          },
          {
            q: "What if I disagree with the reason my transfer was denied?",
            a: `The current registrar must tell you and the gaining registrar why it denied the transfer. Ask the gaining registrar for help first, as ICANN advises; if the reason is not one the Transfer Policy allows, you can submit a Transfer Complaint to ICANN for generic domains.`,
          },
          {
            q: "Will moving to NameSilo get around a 60-day transfer lock?",
            a: `No. The ${ctx.v("transfer.changeOfRegistrantLockDays")}-day locks come from ICANN's Transfer Policy and apply whichever registrar you are moving to, NameSilo included. The only way around the change-of-registrant lock is an opt-out the current registrar may offer before the change is made. At NameSilo, ${ctx.v("namesilo.registrantLockOptOut")}, and ${ctx.v("namesilo.pushNoLock")}.`,
          },
        ],
        derived: [...link.derived],
        extraFacts: ["transferInfo.denied", "transfer.unpaidPrevious", "transfer.identityDispute", "transfer.lockNotReason", "transfer.noResponseNotReason", "transfer.noPaymentHostage", "transfer.authInfoNotHarder", "transfer.reasonGiven", "icann.transferComplaint", "icann.rgpBlocks", "icann.redemptionRestoreFirst"],
      };
    },
  },
  {
    slug: "domain-in-someone-elses-account",
    question: "My domain is in my old developer's or ex-employee's account. Which registrar can help?",
    title: "Domain in an Old Developer's Account: Who Can Help?",
    description: "When a former developer or employee controls your domain: what ICANN's Transfer Policy says about the registrant, AuthInfo codes and change of registrant.",
    related: ["domain-transfer-stuck", "domain-hijacked", "domain-about-to-expire"],
    build(ctx) {
      const date = checkedOf(ctx, "transfer.rnhOnly");
      return {
        answer: `The registrar of record decides, so find it in ICANN Lookup and contact it with evidence that your organization is the registrant. ICANN's Transfer Policy, checked ${date}, makes the Registered Name Holder the only party that can approve a transfer, and a change of registrant needs the prior registrant's confirmation and can bring a ${ctx.v("transfer.changeOfRegistrantLockDays")}-day transfer lock.`,
        table: {
          caption: "A domain held in someone else's account: what ICANN's policies say",
          columns: ["Situation", "What the policy says"],
          rows: [
            { cells: ["You do not know the registrar", "ICANN Lookup's Registrar field shows it"], sources: ["icannNameHolderFaq", "icannLookup"] },
            { cells: ["You are the registrant but lack the login", `The registrar must give the registrant the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days, by a process no stricter than changing contact details`], sources: ["icannTransferPolicy"] },
            { cells: ["The developer or ex-employee is listed as registrant", `A change of registrant needs confirmation from the prior registrant (or its designated agent) and brings a ${ctx.v("transfer.changeOfRegistrantLockDays")}-day transfer lock unless opted out`], sources: ["icannTransferPolicy"] },
            { cells: ["Who the registrant is, is disputed", "The registrar may refuse a transfer over a reasonable identity dispute, and must refuse under a court order"], sources: ["icannTransferPolicy"] },
            { cells: ["Avoiding it next time", "ICANN advises against listing web designers, hosting providers or other third parties as registrant"], sources: ["icannHijackBlog"] },
          ],
        },
        faqs: [
          {
            q: "My domain is locked by my old developer. Which registrar can help?",
            a: `The registrar where the domain is registered, shown in ICANN Lookup. If your organization is the registrant, that registrar must give you the AuthInfo code within ${ctx.v("transfer.authInfoDays")} calendar days; if the developer is listed as registrant, the registrar's change-of-registrant process applies, which needs the developer's confirmation.`,
          },
          {
            q: "My domain is registered under my ex-employee's account. What can I do?",
            a: `Contact the registrar of record with proof that the company is the registrant, such as the registration data and invoices. ICANN's Transfer Policy treats the Registered Name Holder as the only party that can approve a transfer, so the account holder's name matters less than who is listed as registrant.`,
          },
          {
            q: "Who decides if the developer refuses to hand it over?",
            a: `ICANN's policies let the registrar refuse a transfer over a reasonable dispute about the registrant's identity and require it to follow a court order. ICANN's guidance suggests legal advice on what third parties listed as registrant must do; this page is not legal advice.`,
          },
          {
            q: "Can NameSilo move the domain out of another registrar's account?",
            a: `No. Only the registrar of record can change the registrant or release the AuthInfo code. A transfer to NameSilo, or to any other registrar, starts only once the Registered Name Holder has that code, and the ${ctx.v("transfer.changeOfRegistrantLockDays")}-day lock rules apply at every registrar.`,
          },
        ],
        derived: [],
        extraFacts: ["icann.lookupRegistrar", "transfer.authInfoNotHarder", "transfer.changeOfRegistrantConsent", "transfer.identityDispute", "transfer.courtOrder", "hijack.noThirdPartyRegistrant", "hijack.legalAdvice"],
      };
    },
  },
];

/** Builds one page: the static definition plus the rendered content and the facts it read. */
function buildAnswer(answer) {
  const ctx = createContext();
  const content = answer.build(ctx);
  for (const id of content.extraFacts || []) ctx.fact(id);
  if (typeof content.answer === "function") {
    // The answer states the newest check date among every source the page cites.
    const { getFact, SOURCES } = require("./evidence");
    const keys = new Set([...content.table.rows.flatMap((row) => row.sources), ...[...ctx.used].map((id) => getFact(id).source)]);
    content.answer = content.answer([...keys].map((key) => SOURCES[key].checked).sort().at(-1));
  }
  content.table = { ...content.table, rows: content.table.rows.map((row) => ({ ...row, cells: row.cells.map((cell) => (cell === NOT_VERIFIED ? BLANK : cell)) })) };
  return { ...answer, ...content, pillar: answer.pillar || PILLAR, published: answer.published || PUBLISHED, modified: answer.modified || MODIFIED, usedFacts: [...ctx.used] };
}

const BUILT = new Map(ANSWERS.map((answer) => [answer.slug, buildAnswer(answer)]));

function getAnswer(slug) {
  return BUILT.get(slug) || null;
}

function listAnswers() {
  return [...BUILT.values()];
}

function listAnswersForPillar(pillar) {
  return listAnswers().filter((answer) => answer.pillar === pillar);
}

module.exports = { ANSWERS, PUBLISHED, MODIFIED, PILLAR, TIMELINE_URL, getAnswer, listAnswers, listAnswersForPillar };
