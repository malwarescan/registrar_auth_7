// Backorder platform facts for /guides/what-is-a-domain-backorder.
// One place for every fee, auction rule and custody fact shown in the
// platform cards and in "The short version" table. Each fact carries the
// SOURCES key it comes from and the date it was checked on the platform's own
// page. "Not verified" means no official page we could read confirmed it; it
// never means the platform lacks the feature.
// Evidence: citations/tld_hubs/analysis/posthog-urlsnatcher-2026-11-30/ (raw
// pages + sha256) and analysis/backorder-research-2026-11-11/.

const { computeTags } = require("../tags/backorder-service-tags");

const NOT_VERIFIED = "Not verified";

// Rows of each platform's micro-table, in display order.
const FACT_ROWS = [
  { key: "upfront", label: "Upfront fee", caption: "What placing the backorder costs" },
  { key: "win", label: "Fee when you win", caption: "Only backorder holder, catch succeeds" },
  { key: "auction", label: "Auction rules", caption: "More than one backorder holder" },
  { key: "lands", label: "Where the domain lands", caption: "Registrar or account after the win" },
  { key: "lock", label: "Post-win restrictions", caption: "Limits on moving or controlling the name" },
  { key: "renewal", label: "Portfolio renewal discount", caption: "Volume pricing on renewals" },
];

// Listed alphabetically; no platform is ranked.
const PLATFORMS = [
  {
    key: "catchclub",
    name: "catch.club (NameSilo)",
    similarTo: "DropCatch and Dynadot backorders: free to place, paid only on a catch, auction when contested.",
    whoFor:
      "Investors who want one backorder to reach many catching services (catch.club says it works with over 10 major and many minor drop-catch platforms) and who accept a private auction among catch.club backorder holders.",
    whoNot:
      "Buyers who need a fixed dollar price before the catch, full registrar control right after the win (catch.club manages the name for the first 60 days), or who do not want to prefund an account.",
    what: [
      "catch.club is NameSilo's backorder platform; its site says it is powered by NameSilo. It places your backorder across multiple catching services and, because caught names are spread across hundreds of registrars, manages the domain for you until it is delivered to your account.",
    ],
    fees: [
      "Placing a backorder costs nothing, but NameSilo asks you to prefund your account with enough to cover the possible backorder fee and registration; the balance stays yours if the catch fails. A single backorder holder pays a 20% commission plus the domain's registration cost. With several backorder holders, the winner pays the winning bid plus the registration fee and the 20% commission. If a competing catcher gets the name, NameSilo states you have no recourse through catch.club.",
    ],
    bottomLine:
      "catch.club trades a flat price for reach across many catching services; budget for the commission and a 60-day handover before you control the name at a registrar.",
    facts: {
      upfront: { value: "None; prefund your account to cover the fee and registration (returned if there is no catch)", sources: ["catchclubResolved"] },
      win: { value: "20% commission plus the domain's registration cost", short: "20% commission plus registration; free to place, account must be prefunded", sources: ["catchclubResolved"] },
      auction: {
        value: "Closed auction for catch.club backorder holders, typically 3 to 7 days; starts at the backorder fee plus registration; losing bidders pay nothing",
        short: "Closed auction among catch.club backorder holders, typically 3 to 7 days",
        sources: ["catchclubResolved"],
      },
      lands: {
        value: "Managed by catch.club for the first 60 days (DNS via an A record in your catch.club account), then delivered to your account at catch.club's registrar partner, which the page does not name",
        short: "Managed by catch.club for 60 days, then delivered to your account at its registrar partner",
        sources: ["catchclubHiw"],
      },
      lock: { value: "60 days of catch.club trustee management; WHOIS updated and all restrictions removed 66 days after delivery", sources: ["catchclubHiw"] },
      renewal: { value: NOT_VERIFIED, sources: [] },
    },
    sources: ["catchclubResolved", "catchclubHiw"],
    checked: "30 November 2026",
  },
  {
    key: "dropcatch",
    name: "DropCatch",
    similarTo: "Park.io: a stated price per caught domain with the registration included.",
    whoFor:
      "Buyers who want a stated per-TLD price that includes the first year, from a catcher that runs its own registrar network: DropCatch says its network of registrars hits the VeriSign servers at frequent intervals every day during the drop window.",
    whoNot:
      "Buyers who want contested names settled privately (DropCatch auctions are public to any verified DropCatch auction user) or who want a won name delivered straight to a registrar other than NameBright.",
    what: [
      "DropCatch is a dedicated drop-catching service. Domains bought through DropCatch are managed at NameBright.com, where you log in with the same email and password as DropCatch.",
      "Its advantage is reach: more registrar connections hitting the registry during the drop means more chances to catch a name. DropCatch says its software has captured more than 1,000,000 domains from the drop, and that bulk partners also use its technology and network of registrars, with DropCatch backorder holders getting priority.",
    ],
    fees: [
      "Backordering costs nothing, and DropCatch charges only if it secures the domain. DropCatch says the price depends on the TLD and includes the first-year registration; we have not verified the current price on an official DropCatch page, so we do not quote a figure. If more than one person backordered the name, it goes to a public auction and the winner pays the second-highest bid plus one bid increment. Your account must be verified to bid, which DropCatch says can take up to 72 hours.",
    ],
    bottomLine:
      "DropCatch gives a known price per TLD and a large registrar network; plan on public competition for popular names and on managing the name at NameBright.",
    facts: {
      upfront: { value: "None; charged only if DropCatch secures the domain", sources: ["dropcatchBackorders"] },
      win: {
        value: "Not verified (DropCatch says the price depends on the TLD and includes the first-year registration)",
        short: "Not verified; varies by TLD, first-year registration included; free to place",
        sources: ["dropcatchBackorders", "dropcatchDiscountClub"],
      },
      auction: {
        value: "Public auction for any verified DropCatch auction user, 3 to 5 days, ends 1 p.m. Mountain Time and never on a weekend; a bid in the last 5 minutes extends it by 5 minutes; winner pays the second-highest bid plus one increment",
        short: "Public auction for verified DropCatch users, 3 to 5 days",
        sources: ["dropcatchAuctions"],
      },
      lands: { value: "NameBright.com (same login as DropCatch)", short: "NameBright.com (same login as DropCatch)", sources: ["dropcatchFaq"] },
      lock: { value: NOT_VERIFIED, sources: [] },
      renewal: { value: NOT_VERIFIED, sources: [] },
    },
    sources: ["dropcatchBackorders", "dropcatchDiscountClub", "dropcatchAuctions", "dropcatchFaq", "dropcatchAbout"],
    checked: "30 November 2026",
  },
  {
    key: "dynadot",
    name: "Dynadot",
    similarTo: "DropCatch: a public auction when several people backorder.",
    whoFor:
      "Investors who already keep their portfolio at Dynadot and want caught names in the same account, where Dynadot's Account Lock asks for an identity check before domains are unlocked or account details change, and relocks after one hour.",
    whoNot:
      "Buyers who want contests settled quickly (backorder auctions run 7 to 10 days and extend on late bids), new accounts with no $5 balance or recent order, or anyone who needs the backorder price before signing in (we could not load it).",
    what: [
      "Dynadot is a registrar that also catches pending-delete domains for its customers. It warns there is no guarantee, because the central registry drops these names and other registrars compete for them. A won backorder auction ends with the domain placed in the winner's Dynadot account.",
    ],
    fees: [
      "You pay only if Dynadot catches the domain. To place a backorder you need $5 in account balance or a completed order of $5 or more in the last 365 days, plus marketplace payment settings. If several people backordered, a public backorder auction runs for 7 to 10 days with the backorder price as the starting bid; the winner has 47 hours to pay, and bids over $2,000 need a 10% deposit. Dynadot's per-domain backorder list returned a bot challenge, so we do not quote its price.",
    ],
    bottomLine:
      "Dynadot keeps a caught name inside an existing Dynadot portfolio; the trade-off is a longer public auction when others want the same name.",
    facts: {
      upfront: { value: "None; requires $5 in account balance or a $5+ order in the last 365 days", sources: ["dynadotPlaceBackorder"] },
      win: { value: "The backorder price listed for the domain (amount not verified: the list returned a bot challenge)", short: "Listed per domain (amount not verified); pay only if caught", sources: ["dynadotPlaceBackorder", "dynadotGuide"] },
      auction: {
        value: "Public auction, 7 to 10 days; starting bid is the backorder price, placed for the first backorder holder; a bid in the last 5 minutes extends it by 5 minutes; winner has 47 hours to pay; bids over $2,000 need a 10% deposit",
        short: "Public backorder auction, 7 to 10 days",
        sources: ["dynadotBackorderAuction"],
      },
      lands: { value: "Your Dynadot account", short: "Your Dynadot account", sources: ["dynadotBackorderAuction"] },
      lock: { value: NOT_VERIFIED, sources: [] },
      renewal: { value: NOT_VERIFIED, sources: [] },
    },
    sources: ["dynadotPlaceBackorder", "dynadotBackorderAuction", "dynadotGuide", "dynadotAccountLock"],
    checked: "30 November 2026",
  },
  {
    key: "parkio",
    name: "Park.io",
    similarTo: "DropCatch: a stated price per caught domain with the registration included.",
    whoFor:
      "Buyers of the extensions Park.io lists, such as .io, .co, .us, .me, .sh, .gg and .ly, who want one flat price with the registration included.",
    whoNot: "Anyone backordering a .com or .net name: neither is in Park.io's list of available extensions.",
    what: [
      "Park.io describes itself as a ccTLD backorder and expired-domain auction service; its home page offers backorders on expiring country-code domains for $99. After a win you manage the domain from your Park.io order page: WHOIS contacts, nameservers and the transfer authorization code.",
    ],
    fees: [
      "Park.io charges $99 per backordered domain, and the registration is included. Your card is charged only if you get the domain. For names a registry classes as premium, you can set a maximum price instead. If more than one person backorders the same domain at the same price, Park.io runs an auction in which the first backorder holder has the first bid; a bid in the last hour moves the close to one hour after that bid, and bids are binding.",
    ],
    bottomLine: "Park.io is the flat-price option for the extensions it lists; it does not list .com.",
    facts: {
      upfront: { value: "None; your card is charged only if you get the domain", sources: ["parkioPricing", "parkioSupport"] },
      win: {
        value: "$99 per backordered domain, registration included (registry-premium names can take a maximum price)",
        short: "$99, registration included; listed extensions only (no .com)",
        sources: ["parkioPricing", "parkioSupport", "parkioHome"],
      },
      auction: {
        value: "Auction when more than one person backorders at the same price; first backorder holder has the first bid; a bid in the last hour moves the close to 1 hour after it (5 minutes for hot auctions); bids are binding",
        short: "Auction among backorder holders at the same price",
        sources: ["parkioSupport"],
      },
      lands: { value: "Your Park.io account (set WHOIS and nameservers, get the transfer code)", short: "Your Park.io account", sources: ["parkioSupport"] },
      lock: { value: "Transfer code after 2 weeks for new users on .io; some registries apply a 60-day transfer wait after registration", sources: ["parkioSupport"] },
      renewal: { value: NOT_VERIFIED, sources: [] },
    },
    sources: ["parkioPricing", "parkioSupport", "parkioHome"],
    checked: "30 November 2026",
  },
];

// Rows in "The short version" that have no platform card.
const SUMMARY_ONLY = [
  {
    name: "SnapNames",
    cells: [
      "Not verified (its site returned a bot challenge on 30 November 2026)",
      NOT_VERIFIED,
      NOT_VERIFIED,
    ],
  },
  { name: "GoDaddy", cells: ["Stopped selling backorders on 8 August 2024", "Not applicable", "Not applicable"] },
];

// "Backorder services compared": every backorder service this repo has data
// for, one row each. Ranking rule (stated on the page): services that charge
// only on a successful catch AND have a verified price come first, then
// pay-on-catch services whose price is not verified, then services whose
// terms are not verified, then services that no longer sell backorders.
// Rows in the same group are ties and are listed alphabetically. A percentage
// commission and a flat fee cannot be put in one order, so catch.club and
// Park.io tie. Each row names the SOURCES key and the date it was checked.
// A cell with no verified value is left blank (TAGS-SPEC rule 4); row tags are
// computed by server/tags/backorder-service-tags.js from data/blog/facts.json.
const SERVICES_COMPARED = [
  {
    group: 1,
    name: "catch.club (NameSilo)",
    platform: "catchclub",
    tagKey: "catchclub",
    price: "20% commission plus the domain's registration cost",
    successOnly: "Yes; prefund your account first",
    auction: "Closed auction among catch.club backorder holders, typically 3 to 7 days",
    source: { key: "catchclubResolved", text: "NameSilo blog" },
    checked: "30 Nov 2026",
  },
  {
    group: 1,
    name: "Park.io",
    platform: "parkio",
    tagKey: "parkio",
    price: "$99 per domain; extensions it lists include .io, .co and .me",
    successOnly: "Yes",
    auction: "Auction when two or more people backorder at the same price",
    source: { key: "parkioPricing", text: "park.io/pricing" },
    checked: "30 Nov 2026",
  },
  {
    group: 2,
    name: "DropCatch",
    platform: "dropcatch",
    tagKey: "dropcatch",
    price: "Varies by extension",
    successOnly: "Yes",
    auction: "Public auction for verified DropCatch users, 3 to 5 days",
    source: { key: "dropcatchBackorders", text: "DropCatch backorders" },
    checked: "30 Nov 2026",
  },
  {
    group: 2,
    name: "Dynadot",
    platform: "dynadot",
    tagKey: "dynadot",
    price: "",
    successOnly: "Yes",
    auction: "Public auction, 7 to 10 days",
    source: { key: "dynadotGuide", text: "Dynadot backorder guide" },
    checked: "30 Nov 2026",
  },
  {
    group: 3,
    name: "Name.com",
    tagKey: "namecom",
    price: "",
    successOnly: "",
    auction: "One backorder per domain name",
    source: { key: "namecomBackorder", text: "Name.com help" },
    checked: "30 Nov 2026",
  },
  {
    group: 3,
    name: "NameJet",
    tagKey: "namejet",
    price: "",
    successOnly: "",
    auction: "",
    source: { key: "namejet", text: "namejet.com" },
    checked: "10 Nov 2026",
  },
  {
    group: 3,
    name: "SnapNames",
    tagKey: "snapnames",
    price: "",
    successOnly: "",
    auction: "",
    source: { key: "snapnames", text: "snapnames.com" },
    checked: "30 Nov 2026",
  },
  {
    group: 4,
    name: "GoDaddy",
    tagKey: "godaddy",
    price: "No longer sold (new backorders stopped 8 August 2024)",
    successOnly: "Not applicable",
    auction: "Not applicable",
    source: { key: "godaddyBackorderEnd", text: "GoDaddy announcement" },
    checked: "9 Nov 2026",
  },
];

// Logical tag columns in this table, in cell order after the service name.
const SERVICES_TAG_COLUMNS = ["price", "charge", "auction"];

function servicesTags() {
  return computeTags(SERVICES_COMPARED.map((row) => row.tagKey), SERVICES_TAG_COLUMNS);
}

// A cell value followed by its computed badge, if any: [text, " ", { tag }].
function tagged(text, slug) {
  if (!slug) return text;
  return text ? [text, " ", { tag: slug }] : [{ tag: slug }];
}

// sources: the SOURCES map from guide-content (passed in to avoid a require cycle).
function servicesComparedTable(sources) {
  const result = servicesTags();
  return {
    className: "guide-services",
    headers: ["Service", "Price if the catch succeeds", "Charged only on success?", "If several people backorder", "Source", "Checked"],
    rows: SERVICES_COMPARED.map((row) => {
      const cells = result.cells[row.tagKey];
      return [
        row.name,
        tagged(row.price, cells.price),
        tagged(row.successOnly, cells.charge),
        tagged(row.auction, cells.auction),
        { text: row.source.text, href: sources[row.source.key].url, source: true },
        row.checked,
      ];
    }),
    rowTags: SERVICES_COMPARED.map((row) => result.rowTags[row.tagKey]),
  };
}

function factValue(platform, key) {
  return platform.facts[key]?.value ?? NOT_VERIFIED;
}

function shortVersionTable() {
  return {
    headers: ["Platform", "What you pay if you win (date checked)", "If several people backorder", "Where the won domain lands"],
    rows: [
      ...PLATFORMS.map((platform) => [
        platform.name,
        platform.facts.win.short || factValue(platform, "win"),
        platform.facts.auction.short || factValue(platform, "auction"),
        platform.facts.lands.short || factValue(platform, "lands"),
      ]),
      ...SUMMARY_ONLY.map((row) => [row.name, ...row.cells]),
    ],
  };
}

function platformCards() {
  return PLATFORMS.map((platform) => ({
    id: `platform-${platform.key}`,
    name: platform.name,
    chips: [
      { label: "Similar to", text: platform.similarTo },
      { label: "Who it's for", text: platform.whoFor },
      { label: "Who it isn't for", text: platform.whoNot },
    ],
    blocks: [
      { heading: `What is ${platform.name.replace(/ \(.*\)$/, "")}?`, paragraphs: platform.what },
      { heading: "How fees work", paragraphs: platform.fees },
    ],
    micro: {
      columns: [platform.name],
      rows: FACT_ROWS.map((row) => ({ label: row.label, caption: row.caption, cells: [factValue(platform, row.key)] })),
    },
    bottomLine: platform.bottomLine,
    sources: platform.sources,
    checked: platform.checked,
  }));
}

module.exports = { NOT_VERIFIED, FACT_ROWS, PLATFORMS, SUMMARY_ONLY, SERVICES_COMPARED, SERVICES_TAG_COLUMNS, servicesTags, shortVersionTable, servicesComparedTable, platformCards };
