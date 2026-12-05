// What each approved post's PDF report pulls from the post itself. Nothing here is new content:
// findings and method entries are prefixes of sentences or paragraphs in the post (the build fails
// if one is not found), and charts name a table in the post (by caption prefix) and the columns to
// plot, or values the post's lead states from its own dataset. Posts without a numeric series get
// no chart.
const { rdapSummary } = require("../blog/store");

/**
 * @typedef {{ col: number, name?: string, pattern?: RegExp }} ChartSeries
 * @typedef {{
 *   title: string,
 *   axis: string,
 *   unit?: "%" | "$" | "",
 *   sourceKey: string,
 *   table?: string,
 *   labelCol?: number,
 *   series?: ChartSeries[],
 *   valueLabel?: (row: string[], columns: string[]) => string,
 *   values?: () => { category: string, rows: Array<{ label: string, value: number, text: string }> },
 * }} ChartSpec
 * @typedef {{ findings: string[], method?: string[], charts?: ChartSpec[] }} ReportConfig
 */

/** @type {Record<string, ReportConfig>} */
const REPORT_CONFIG = {
  "dropping-domain-catch-rates": {
    findings: [
      "All 954 sampled names in pending delete due on December 5, 2026 were deleted that day",
      "The rates in these two tables are unweighted sample rates",
      "Weighted, 4-5 character names were caught 15.4% of the time",
      "Registered later means after that but before the recheck",
      "On December 5, 2026 new registrations inside the first hour were seen",
      "DropCatch / NameBright's 34 catches came through 34 different registrar IDs",
    ],
    method: ["How it was measured", "How it is computed", "These are point estimates"],
    charts: [
      {
        title: "Caught at the drop by character type (unweighted, sampled names)",
        table: ".com names registered again within 60 minutes",
        series: [{ col: 2 }],
        axis: "Caught at the drop (% of sampled names)",
        unit: "%",
        sourceKey: "catchRatesData",
        valueLabel: (row, columns) => `${row[2]} (${columns[3]}: ${row[3]})`,
      },
      {
        title: "Caught at the drop by length (unweighted, sampled names)",
        table: "The same names by length",
        series: [{ col: 2 }],
        axis: "Caught at the drop (% of sampled names)",
        unit: "%",
        sourceKey: "catchRatesData",
        valueLabel: (row, columns) => `${row[2]} (${columns[3]}: ${row[3]})`,
      },
      {
        title: "Names caught within the hour, by registrar group",
        table: "Who registered the 105 names caught within the hour",
        series: [{ col: 1 }],
        axis: "Names caught (count of sampled catches)",
        unit: "",
        sourceKey: "catchRatesData",
        valueLabel: (row) => `${row[1]} (${row[2]})`,
      },
      {
        title: "Break-even value by name type, at a hypothetical $100.00 catch charge",
        table: "Break-even:",
        series: [{ col: 2 }],
        axis: "Break-even value (US dollars)",
        unit: "$",
        sourceKey: "catchRatesData",
        valueLabel: (row, columns) => `${row[2]} (${columns[3].toLowerCase()}: ${row[3]})`,
      },
    ],
  },
  "buying-an-expired-domain-auctions-age-spam": {
    findings: [
      "NameSilo: days 5-41 after expiry",
      "Porkbun: it may be listed on days 26-37",
      "If the name is not renewed or sold, wait out 30 days of redemption",
      "These figures cover 29,089 listings",
      "Of the 335 names created before 2015, 268 were .com",
      "At fetch time 278 of the 314 listings with a bid",
      "Google's spam policies page does not say whether an expired domain helps rankings",
    ],
    method: ["We fetched NameSilo's active expired-domain auctions", "The 25,747 names from 2025"],
    charts: [
      {
        title: "Bid rate by creation year of the current registration",
        table: "NameSilo expired-domain auction listings by creation year",
        series: [{ col: 4 }],
        axis: "Listings with any bid at fetch (% of listings)",
        unit: "%",
        sourceKey: "auctionSnapshot",
        valueLabel: (row) => `${row[4]} (${row[3]} of ${row[1]})`,
      },
      {
        title: "Share of listings by creation year of the current registration",
        table: "NameSilo expired-domain auction listings by creation year",
        series: [{ col: 2 }],
        axis: "Share of listings (%)",
        unit: "%",
        sourceKey: "auctionSnapshot",
        valueLabel: (row) => `${row[2]} (${row[1]} listings)`,
      },
      {
        title: "Listings in the five most-listed extensions",
        table: "The five most-listed extensions",
        series: [{ col: 1 }],
        axis: "Listings (count)",
        unit: "",
        sourceKey: "auctionSnapshot",
        valueLabel: (row) => `${row[1]} (${row[2]}; bid rate ${row[4]})`,
      },
    ],
  },
  "find-expiring-domains-before-they-drop": {
    findings: [
      "RDAP's redemption period announces a drop 35 days ahead",
      "If no service catches it, anyone can register it at the normal price",
      "One download per 24 hours",
      "All 5 redemption names returned NXDOMAIN",
      "The registrar picks it: days 39-42 after expiry at NameSilo in our sample",
    ],
    method: ["Day 0 is the expiry date", "On December 4, 2026 we queried 7 names"],
    charts: [
      {
        title: "Sample .com names: auction close, last change and computed release, in days after expiry",
        table: "RDAP status and .com DNS on December 4, 2026",
        series: [
          { col: 1, pattern: /Day (\d+)/ },
          { col: 2, pattern: /Day (\d+)/ },
          { col: 6, pattern: /\(day (\d+) after expiry\)/ },
        ],
        axis: "Days after expiry",
        unit: "",
        sourceKey: "rdapDnsCheck",
      },
    ],
  },
  "redemption-period-by-extension": {
    findings: [
      "A gTLD is released 35 days after deletion",
      "A .uk renews at any point up to day 90",
      "A .uk drops 95 days after its expiry date",
      "A deleted .de is re-registered for the last holder within 30 days",
      "A deleted gTLD is restored through the deleting registrar within 30 days",
      "A deleted .co is restored through its registrar within 30 days",
    ],
    method: ["Each row is computed from that registry's published periods"],
  },
  "should-you-backorder-check-rdap-status": {
    findings: [
      "In this sample last changed fell 39-42 days after expiry",
      "Our 54 names were all at NameSilo",
      "The registrar that deleted it can restore it at the request of the registrant",
      "5 days remain",
      "Any time in a .com's 30 days of redemption",
    ],
    method: ["RDAP does not label the deletion date"],
    charts: [
      {
        title: "RDAP status of the 54 sampled expired .com names, December 3, 2026",
        axis: "Names (count)",
        unit: "",
        sourceKey: "rdapSample",
        values: () => {
          const summary = rdapSummary();
          return {
            category: "Status found",
            rows: [
              { label: "In redemption period", value: summary.redemption, text: String(summary.redemption) },
              { label: `With a ${summary.renewedExpiryYears.join(", ")} expiry (renewed or sold at auction before deletion)`, value: summary.renewed, text: String(summary.renewed) },
            ],
          };
        },
      },
    ],
  },
  "stop-domain-expiring-by-accident": {
    findings: [
      "ICANN's first required notice goes out 26-35 days before expiry",
      "Cloudflare first tries about 30 days before expiry",
      "Before expiry and through Dynadot's grace period of typically 30 days",
      "At Porkbun a lapsed name may be listed at auction on days 26-37",
    ],
    charts: [
      {
        title: "Dynadot regular prices: renewing on time vs restoring after deletion",
        table: "Dynadot regular prices, renewing on time",
        series: [
          { col: 1, name: "Renew (before expiry and through grace)" },
          { col: 2, name: "Restore (redemption)" },
        ],
        axis: "Price (US dollars)",
        unit: "$",
        sourceKey: "dynadotTlds",
      },
    ],
  },
  "which-backorder-service-to-use": {
    findings: [
      "Park.io's $99.00 includes registration",
      "DropCatch's and Dynadot's auctions are public",
      "Payment windows: Dynadot 47 hours",
      "DropCatch points to a per-TLD price list that did not load for us",
    ],
    method: ["The placement column stays at $0.00"],
  },
  "domain-expired-what-to-do-today": {
    findings: [
      "NameSilo allows renewal before day 31",
      "Compare it with the restore price, for example $100.92",
      "Dynadot and Namecheap state the regular renewal price for about 30 days",
      "For 5 days",
      "At Porkbun, once the name receives a bid on days 26-37",
    ],
    method: ["Dynadot is the one registrar here whose pricing page lists a restore price"],
    charts: [
      {
        title: "Dynadot regular prices by phase, one year of the name",
        table: "Dynadot regular prices, one year of the name",
        series: [
          { col: 1, name: "Days 1-30, renew" },
          { col: 2, name: "Redemption, restore" },
          { col: 5, name: "After the drop, register" },
        ],
        axis: "Price (US dollars)",
        unit: "$",
        sourceKey: "dynadotTlds",
      },
    ],
  },
};

/** One stable path per report: /reports/<slug>.pdf. */
const REPORTS_URL_PREFIX = "/reports";
const reportPath = (slug) => `${REPORTS_URL_PREFIX}/${slug}.pdf`;

module.exports = { REPORT_CONFIG, REPORTS_URL_PREFIX, reportPath };
