// Decision post: which backorder service, or services, to place a backorder with.
// Every fee, day count and rule is read from data/blog/facts.json; the worked
// auction example applies DropCatch's published increment table to two
// illustrative max bids listed in the evidence pack.
const { val, usd, range, NOT_VERIFIED, cite } = require("../store");
const { computeTags, summarySentences, methodLines, METHOD_INTRO } = require("../../tags/backorder-service-tags");

/** Rows and tag columns of the per-service terms table (TAGS-SPEC row tags). */
const TERMS_ROWS = ["catchclub", "dropcatch", "dynadot", "godaddy", "namejet", "parkio", "snapnames"];
const TERMS_COLUMNS = ["price", "charge", "extensions", "auction", "custody", "refund"];

/** Illustrative inputs for the cost computation (reader inputs, not market data). */
const YOUR_MAX = 500;
const RIVAL_MAX = 300;
const LARGE_BID = 2500;

/** "$2,500.00": usd() with thousands separators, for amounts of four digits or more. */
const usdc = (amount) => `$${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** DropCatch: the increment that applies at a given current bid. */
function dropcatchIncrement(amount) {
  const tier = val("dropcatch.increments").find(([from, to]) => amount >= from && (to === null || amount <= to));
  return tier[2];
}

/** Proxy-bid result at DropCatch: the second-highest max bid plus one increment, capped at the top max bid. */
function dropcatchClearingPrice(top, second) {
  return Math.min(top, second + dropcatchIncrement(second));
}

/** Services that charge only on a catch place backorders for nothing; a service without that statement has no computed fee. */
const CHARGES_ONLY_ON_CATCH = {
  "catch.club": true, // catchclubResolved: "You only pay if catch.club successfully catches the domain."
  DropCatch: val("dropcatch.placeFree"),
  Dynadot: val("dynadot.backorderChargeOnSuccess"),
  "Park.io": true, // parkioPricing: "Your card is only charged if you get the domain."
};
const placeFee = (service) => (CHARGES_ONLY_ON_CATCH[service] ? 0 : null);
const placeFees = (services) => services.reduce((sum, service) => sum + placeFee(service), 0);

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "which-backorder-service-to-use",
  title: "Which backorder service to use: what each charges, when it charges, and what happens when several people want the same name",
  description:
    "catch.club, DropCatch, Dynadot and Park.io charge nothing at placement, but each backorder commits you to that service's charge if it catches the name. Per-service charge, extensions, auction rules, delivery and refunds from each service's own pages; SnapNames, NameJet and GoDaddy not verified.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-03",
  status: "approved",
  // namesilo.com is the primary source for rules this post states, so its NameSilo and catch.club sources are live links.
  linkOwner: true,
  critic: { date: "2026-12-03", passes: 4, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 4)" },
  approval: { by: "site owner (in chat: \"work autonomously\" / \"publish all of them now\")", date: "2026-12-03" },
  evidence: {
    trigger:
      "Backorder buyers ask what each service charges, when, and what happens when several people want the same name. The answers they find repeat one third-party comparison table without the services' own terms: when the card is charged, which extensions each service covers, how long the auction runs and who can bid in it.",
    numbers: [
      { label: "Park.io price per backordered name, registration included", value: "$99", source: "https://park.io/pricing", date: "2026-12-03" },
      { label: "catch.club commission", value: "20% plus registration", source: "https://www.namesilo.com/blog/en/domain-backorder/how-multiple-backorders-are-resolved", date: "2026-12-03" },
      { label: "Services examined", value: "7", source: "catch.club, DropCatch, Dynadot, GoDaddy, NameJet, Park.io, SnapNames official pages (sources list)", date: "2026-12-03" },
      { label: "Services whose terms we could read", value: "4", source: "catch.club, DropCatch, Dynadot, Park.io official pages", date: "2026-12-03" },
      { label: "Illustrative max bids in the worked auction example (reader inputs, not market data)", value: "$500.00 and $300.00", source: "Worked example chosen for this post", date: "2026-12-03" },
      { label: "Illustrative large bid for the Dynadot deposit example", value: "$2500.00", source: "Worked example chosen for this post", date: "2026-12-03" },
      { label: "Computed DropCatch clearing price for the worked example", value: "$320.00", source: "DropCatch auctions page: second-highest bid plus the $20 increment for bids of $200-$499", date: "2026-12-03" },
      { label: "Computed Dynadot deposit on a $2,500 bid", value: "$250.00", source: "Dynadot backorder auction help page: 10% deposit on bids over $2,000", date: "2026-12-03" },
          ],
    rejectedAlternatives: [
      { option: "Quote DropCatch's backorder price as $59", why: "No official DropCatch page we could read states it; its per-TLD price list did not load, and the only $59 on its pages is the marketplace's maximum auction start price." },
      { option: "Fill SnapNames, NameJet and GoDaddy terms from third-party comparison tables", why: "Not official pages. Their own sites returned HTTP 403 on 2026-12-03 and we did not bypass the block, so their terms stay Not verified." },
      { option: "Rank the services or name one to use", why: "Prices for two of the four readable services are not verified, and catch rates are not published on any page we read, so there is no sourced basis for an order." },
    ],
    artifacts: ["data/blog/facts.json", "data/blog/sources.json", "https://www.dropcatch.com/hiw/auctions"],
  },
  build() {
    const pd = val("icann.pendingDeleteDays");
    const coPd = val("co.pendingDeleteDays");
    const parkPrice = usd(val("parkio.price"));
    const cc = val("catchclub.commission");
    const ccDays = range("catchclub.auctionDays");
    const dcDays = range("dropcatch.auctionDays");
    const dyDays = range("dynadot.backorderAuctionDays");
    const cutoff = val("dropcatch.cutoffUtc");
    const depositPct = val("dynadot.depositPct");
    const depositOver = val("dynadot.depositThreshold");
    const deposit = (LARGE_BID * depositPct) / 100;
    const eligibility = usd(val("dynadot.backorderEligibility"));
    const eligibilityDays = val("dynadot.eligibilityDays");
    const dynadotConditions = `${eligibility} in balance or a ${eligibility}+ order in the last ${eligibilityDays} days, default marketplace payment settings set, and no ban from Dynadot auctions`;
    const [ccPayFrom, ccPayTo] = val("catchclub.payHours");
    const clearing = dropcatchClearingPrice(YOUR_MAX, RIVAL_MAX);
    const increment = dropcatchIncrement(RIVAL_MAX);
    const comServices = ["catch.club", "Dynadot", "DropCatch"];
    const dcLength = `${dcDays} days per its auctions page (its backorders page says 3 days)`;
    const overlap = "whether a catch.club order and your direct order at a platform catch.club uses could both claim the same catch";
    // Computed row tags: at most one badge per cell; a tag on more than 45% of rows is a sentence only.
    const tags = computeTags(TERMS_ROWS, TERMS_COLUMNS);
    const tagged = (key, column, text) => {
      const slug = tags.cells[key][column];
      if (!slug) return text;
      return text ? `${text} {{tag:${slug}}}` : `{{tag:${slug}}}`;
    };
    const blankRow = (name) => [name, "", "", "", "", "", ""];

    return {
      lead: [
        `Nothing is charged at placement by catch.club, DropCatch, Dynadot or Park.io, but each backorder commits you to that service's charge if it catches the name: Park.io ${parkPrice} with registration (no .com), catch.club a ${cc}% commission on a base it does not state plus registration, and DropCatch and Dynadot ${NOT_VERIFIED}. When several people backordered at the service that catches it, the name goes to auction there: DropCatch ${dcDays} days and Dynadot ${dyDays} days, both public, catch.club typically ${ccDays} days among its own backorder holders only. SnapNames, NameJet and GoDaddy returned HTTP 403 when we checked on December 3, 2026, so their terms are ${NOT_VERIFIED}.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "Where to place a backorder, by extension, phase and budget",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.io before its pending delete ends (length ${NOT_VERIFIED}), budget around ${parkPrice}`,
              `Backorder at Park.io: ${parkPrice} per name, registration included, charged only if you get it`,
              `Park.io lists ${val("parkio.extensionList")} ${cite("parkioHome")}. None of the other three services' pages we could read names .io, and the .io registry pages state no pending-delete length ${cite("nicIoTerms")}`,
              "That the name is on Park.io's drop list; its FAQ says some dropping names are left off",
            ],
            [
              `.co in its ${coPd}-day pending delete`,
              "Backorder at Park.io and at Dynadot; neither charges unless it catches the name",
              `Park.io lists .co ${cite("parkioHome")} at ${parkPrice} ${cite("parkioPricing")}. Dynadot's help page lists ${val("dynadot.backorderExtensions")} ${cite("dynadotBackorderService")}; its price is ${NOT_VERIFIED} ${cite("dynadotBackorderList")}. The .CO registrar guide gives ${coPd} days of pending delete ${cite("coRegistrarGuide")}`,
              `Dynadot's conditions: ${dynadotConditions}`,
            ],
            [
              `.com in its ${pd}-day pending delete, one name you want`,
              "Backorder at the services that list .com (catch.club, DropCatch, Dynadot) whose charge you would pay. Park.io does not list .com",
              `Each charges only on a catch, and the first registration request at the drop wins ${cite("catchclubResolved")}, so one catch means one charge (one exception is unverified; see the cost section)`,
              `catch.club's prefund (amount ${NOT_VERIFIED}), Dynadot's conditions, and DropCatch's ${cutoff} cutoff on drop day`,
            ],
            [
              `.com with a fixed budget, before its ${pd}-day pending delete ends`,
              `Read the charge on each service's own pages before placing ${cite("nsqBackorder")}; for DropCatch and Dynadot we could not`,
              `DropCatch says its price depends on the TLD and includes the first-year registration; its price list did not load for us ${cite("dropcatchBackorders")}, and Dynadot's backorder list returned HTTP 403 ${cite("dynadotBackorderList")}. DropCatch also offers a Discount Club backorder on .com and .net at a price you name, filled only when no Regular or partner backorder exists`,
              "Whether the charge includes the first year of registration, and how contested the name is",
            ],
            [
              `.com that several people backordered, after the ${pd}-day pending delete ends`,
              "Set your ceiling before the drop: you cannot choose which service catches it, and each runs its own auction",
              `DropCatch: public, ${dcLength} ${cite("dropcatchAuctions")}. Dynadot: public, ${dyDays} days ${cite("dynadotBackorderAuction")}. catch.club: typically ${ccDays} days, only catch.club backorder holders bid ${cite("catchclubResolved")}`,
              `DropCatch account verification, which can take up to ${val("dropcatch.verifyHours")} hours before you can bid`,
            ],
            [
              `.com with a ceiling above ${usdc(depositOver)}, on auction day at Dynadot`,
              `Be ready to post a ${depositPct}% deposit on any bid over ${usdc(depositOver)}`,
              `Dynadot requires the deposit, locked until you are outbid or pay, and forfeits it if you win and do not pay ${cite("dynadotBackorderAuction")}. How it is collected is ${NOT_VERIFIED}`,
              `That you can post ${depositPct}% of any bid over ${usdc(depositOver)} before you place it`,
            ],
            [
              `.com or .net at SnapNames, NameJet or GoDaddy, before the ${pd}-day pending delete ends`,
              "Read each one's price, charge timing and auction rules on its own site before placing",
              `Their sites returned HTTP 403 on December 3, 2026 ${cite("snapnamesFaq")} ${cite("namejetHome")} ${cite("godaddyBackorder")}; we did not bypass it, so every term is ${NOT_VERIFIED}`,
              "Whether you are charged at placement or only on a catch",
            ],
          ],
        },
        {
          type: "table",
          caption: `Each service's terms as stated on its own pages: catch.club ${cite("catchclubResolved")} ${cite("catchclubHowItWorks")}; DropCatch ${cite("dropcatchBackorders")} ${cite("dropcatchAuctions")}; Dynadot ${cite("dynadotBackorderService")} ${cite("dynadotBackorderAuction")}; Park.io ${cite("parkioPricing")} ${cite("parkioFaq")}`,
          columns: ["Service", "Charge on a catch, no rivals", "When charged", "Extensions it lists", "Several backorders", "When you control the name", "Refunds"],
          rows: [
            [
              "catch.club (NameSilo's backorder platform)",
              tagged("catchclub", "price", `${cc}% commission plus registration`),
              tagged("catchclub", "charge", "Only on a catch; you prefund the fee and registration first"),
              tagged("catchclub", "extensions", `${val("catchclub.extensions")} and more`),
              tagged("catchclub", "auction", `Private auction, typically ${ccDays} days, catch.club backorder holders only; highest bid plus registration and the ${cc}% commission`),
              tagged("catchclub", "custody", `catch.club manages it for the first ${val("catchclub.trusteeDays")} days, then delivers it; Whois is updated ${val("catchclub.whoisDays")} days after delivery`),
              tagged("catchclub", "refund", "Prefund stays in your account if the catch fails; losing bidders' fees are refunded or credited"),
            ],
            [
              "DropCatch",
              tagged("dropcatch", "price", "Depends on the TLD; includes the first-year registration"),
              tagged("dropcatch", "charge", "Only if it secures the name; binding after the drop-day cutoff"),
              tagged("dropcatch", "extensions", `${val("dropcatch.extensions")} and Identity Digital TLDs`),
              tagged("dropcatch", "auction", `Public auction, ${dcLength}, open to any verified DropCatch user; proxy bids`),
              tagged("dropcatch", "custody", "Delivered to your NameBright account as soon as payment is taken; DropCatch takes payment for fulfilled backorders just after 2:00 AM MST"),
              tagged("dropcatch", "refund", ""),
            ],
            [
              "Dynadot",
              tagged("dynadot", "price", ""),
              tagged("dynadot", "charge", "Only if it catches the name; you agree to pay when you place"),
              tagged("dynadot", "extensions", `${val("dynadot.backorderExtensions")} and more`),
              tagged("dynadot", "auction", `Public auction, ${dyDays} days; the first backorder holder starts with a bid at the backorder price`),
              tagged("dynadot", "custody", "In your account once the order is paid"),
              tagged("dynadot", "refund", ""),
            ],
            blankRow("GoDaddy"),
            blankRow("NameJet"),
            [
              "Park.io",
              tagged("parkio", "price", `${parkPrice}; registry-premium names at a maximum price you set`),
              tagged("parkio", "charge", "Only if you get the name"),
              tagged("parkio", "extensions", val("parkio.extensionList")),
              tagged("parkio", "auction", "Auction when two or more backorder at the same price; the first backorder holder has the first bid"),
              tagged("parkio", "custody", "Full, sole owner once charged"),
              tagged("parkio", "refund", `Account credit refunds carry a ${val("parkio.creditRefundFeePct")}% fee`),
            ],
            blankRow("SnapNames"),
          ],
          rowTags: TERMS_ROWS.map((key) => tags.rowTags[key]),
        },
        { type: "p", text: "Tags in the terms table, computed from each service's own pages (a blank cell means no official page we could read stated that term on the check date):" },
        { type: "list", items: summarySentences(tags, { dateStyle: "iso" }) },
        { type: "h3", id: "how-tags-are-assigned", text: "How tags are assigned" },
        { type: "p", text: METHOD_INTRO },
        { type: "list", items: methodLines(tags) },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            `**The extension.** It decides which services can take the order at all: Park.io lists no .com, and of the four services whose pages we could read, only Park.io's names .io ${cite("parkioHome")}.`,
            `**The name's status.** A backorder acts at the drop, when the deleted name becomes available ${cite("nsqDropCatching")}; a name the owner restores or the registrar sells never gets there. [Check its RDAP status first](/blog/should-you-backorder-check-rdap-status).`,
            "**The charge you commit to at each service.** Placing is free, but each service you add is one more charge you agree to pay if that service catches the name.",
            `**Your ceiling if others backordered too.** catch.club auctions a contested catch among its own backorder holders only ${cite("catchclubResolved")}; DropCatch's and Dynadot's auctions are public, so anyone verified there can bid against you ${cite("dropcatchAuctions")} ${cite("dynadotBackorderAuction")}.`,
            `**How soon you need control.** catch.club manages a caught name for its first ${val("catchclub.trusteeDays")} days before delivery ${cite("catchclubHowItWorks")}; DropCatch, Dynadot and Park.io state delivery on payment or at once ${cite("dropcatchBackorders")} ${cite("dynadotBackorderService")} ${cite("parkioFaq")}.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: placing backorders before the drop" },
        {
          type: "list",
          ordered: true,
          items: [
            `**Before the name enters pending delete (${pd} days for .com, ${coPd} for .co, ${NOT_VERIFIED} for .io), list the services that cover the extension.** Those pending-delete lengths come from ICANN ${cite("icannExpiryFaq")} and the .CO registry ${cite("coRegistrarGuide")}; the .io registry pages state none ${cite("nicIoTerms")}. Use the terms table above: for .com that is catch.club, DropCatch and Dynadot; for .io, Park.io.`,
            `**Next, read each charge on the service's own pages.** DropCatch points to a per-TLD price list that did not load for us, and Dynadot's backorder list returned HTTP 403; both are ${NOT_VERIFIED} here ${cite("dropcatchBackorders")} ${cite("dynadotBackorderList")}. Park.io charges ${parkPrice} with registration included ${cite("parkioPricing")}.`,
            `**Then meet each service's conditions.** catch.club: prefund the fee and registration ${cite("catchclubResolved")}. Dynadot: ${dynadotConditions} ${cite("dynadotPlaceBackorder")}. DropCatch: verify your account, which can take up to ${val("dropcatch.verifyHours")} hours, before you can bid in an auction ${cite("dropcatchAuctions")}.`,
            `**Drop day, before ${cutoff} for .com and .net at DropCatch.** After that cutoff a DropCatch backorder is binding ${cite("dropcatchBackorders")}. Park.io lets you delete an order before the drop date; the other services' cutoffs are ${NOT_VERIFIED}.`,
            `**After the drop, if you were the only backorder holder at the service that caught it.** Pay its charge; Dynadot cancels an unpaid backorder order after ${val("dynadot.backorderPayHours")} hours for most TLDs and bans buyers who do not pay ${cite("dynadotBackorderService")}.`,
            `**After the drop, if it goes to auction.** Bid up to your ceiling. Payment windows: Dynadot ${val("dynadot.auctionPayHours")} hours ${cite("dynadotBackorderAuction")}, DropCatch ${val("dropcatch.payDays")} days ${cite("dropcatchAuctions")}, catch.club typically ${ccPayFrom}-${ccPayTo} hours ${cite("catchclubResolved")}.`,
          ],
        },

        { type: "h2", id: "cost-at-several-services", text: "What backorders at one, two or three services commit you to, and what an auction adds" },
        {
          type: "table",
          caption: "Backorders for one name at several services: charged at placement, required before the drop, and the charge you commit to",
          columns: ["Services", "Charged at placement", "Required before the drop", "Charge you commit to if the name is caught with no rivals"],
          rows: [
            ["Park.io, for an .io", usd(placeFees(["Park.io"])), "Nothing for standard names; for registry-premium names Park.io pre-authorizes your card for your maximum price", `${parkPrice}, registration included ${cite("parkioPricing")}`],
            ["DropCatch, for a .com", usd(placeFees(["DropCatch"])), `An account, which requires a photo ID upload; verification (up to ${val("dropcatch.verifyHours")} hours) is needed only to bid, and backorders can be placed while it is pending ${cite("dropcatchAuctions")}`, `DropCatch's backorder price: ${NOT_VERIFIED} ${cite("dropcatchBackorders")}`],
            ["DropCatch and Dynadot, for a .com", usd(placeFees(["DropCatch", "Dynadot"])), `Dynadot: ${dynadotConditions} ${cite("dynadotPlaceBackorder")}`, `The charge at whichever one catches it; both ${NOT_VERIFIED}`],
            ["catch.club, DropCatch and Dynadot, for a .com", usd(placeFees(comServices)), `Plus catch.club's prefund for the fee and registration (amount ${NOT_VERIFIED}), which stays in your account if it misses ${cite("catchclubResolved")}`, `The charge at whichever one catches it: catch.club ${cc}% commission on a base ${NOT_VERIFIED} plus registration; DropCatch and Dynadot ${NOT_VERIFIED}`],
          ],
        },
        {
          type: "p",
          text: `The placement column stays at ${usd(0)} because each service says it charges only on a catch, and a dropped name is registered once, by the first service to get its request in ${cite("catchclubResolved")}. Each service you add is one more charge you have agreed to, but a name is caught only once, so you owe one charge per catch. One exception is ${NOT_VERIFIED}: ${overlap}. None of these pages publishes catch rates, so what an extra service adds to your odds is unknown.`,
        },
        {
          type: "table",
          caption: `Worked auction: you set a max bid of ${usd(YOUR_MAX)}, one rival set ${usd(RIVAL_MAX)}, at the service that caught the name`,
          columns: ["Service that caught it", "Auction", "Who can bid", "What you pay", "Pay within"],
          rows: [
            ["DropCatch", `Public, ${dcLength}; a bid in the last ${val("dropcatch.extendMinutes")} minutes extends it`, "Any verified DropCatch user", `${usd(clearing)}: the second-highest bid (${usd(RIVAL_MAX)}) plus the ${usd(increment)} increment for bids from $200 to $499 ${cite("dropcatchAuctions")}`, `${val("dropcatch.payDays")} days`],
            ["Dynadot", `Public, ${dyDays} days; a bid in the last ${val("dynadot.extendMinutes")} minutes extends it`, "The public", `${NOT_VERIFIED}: Dynadot uses proxy bidding, and its increments are not on the help pages we read ${cite("dynadotBackorderAuction")}`, `${val("dynadot.auctionPayHours")} hours`],
            ["catch.club", `Private, typically ${ccDays} days`, "catch.club backorder holders only", `Your winning bid plus registration plus the ${cc}% commission; how the winning bid is set and the commission base are ${NOT_VERIFIED} ${cite("catchclubResolved")}`, `Typically ${ccPayFrom}-${ccPayTo} hours`],
            ["Park.io, for names it lists", `Length ${NOT_VERIFIED}; a bid in the last hour extends the close to one hour after it ${cite("parkioFaq")}`, NOT_VERIFIED, NOT_VERIFIED, NOT_VERIFIED],
          ],
        },
        {
          type: "p",
          text: `With a max bid of ${usdc(LARGE_BID)} at Dynadot, the ${depositPct}% deposit is ${usd(deposit)}, locked until you are outbid or pay ${cite("dynadotBackorderAuction")}. If you lose an auction, catch.club says losing bidders pay nothing ${cite("catchclubResolved")}, and at DropCatch the highest bidder pays ${cite("dropcatchAuctions")}.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            "**A DropCatch or Dynadot price.** Once read on their own pages, their no-rival charge can be compared with Park.io's and catch.club's.",
            "**SnapNames, NameJet or GoDaddy terms.** If any charges at placement rather than on a catch, adding it would cost money even when it misses.",
            `**catch.club stating what its ${cc}% is taken from.** Its no-rival charge cannot be computed until it does ${cite("catchclubResolved")}.`,
            `**Services that catch through other services.** catch.club says it works with over ${val("catchclub.platforms")} drop-catch platforms without naming them ${cite("catchclubHowItWorks")}, and DropCatch says its own backorder customers get priority over its bulk partners. If one of those platforms is a service you also used, two of your orders could meet on one catch.`,
            "**A contested name with a small budget.** DropCatch's Discount Club is filled only when no Regular or partner backorder exists, and DropCatch says contested names have a low chance of being caught through it.",
            `**When not to add a service.** If you would not pay its charge, cannot fund catch.club's prefund, or cannot pay within Dynadot's ${val("dynadot.auctionPayHours")} hours ${cite("dynadotBackorderAuction")}, leave that service out.`,
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Does backordering one name at three services cost three times as much?",
              answer: `Not at placement: catch.club, DropCatch and Dynadot charge nothing until they catch the name, and a dropped name is registered once. Each backorder still commits you to that service's charge if it catches it; the cost section notes one unverified exception for catch.club orders.`,
            },
            {
              question: "What is the difference between catch.club's auction and DropCatch's?",
              answer: `catch.club's auction is private: only catch.club backorder holders bid, typically for ${ccDays} days, and the highest bidder adds registration and a ${cc}% commission. DropCatch's is public: any verified DropCatch user can bid for ${dcDays} days, and the highest bidder pays the second-highest bid plus one increment.`,
            },
            {
              question: `Is Park.io's ${parkPrice} comparable to catch.club's commission?`,
              answer: `Only partly. Park.io's ${parkPrice} includes registration ${cite("parkioPricing")}, but Park.io lists no .com. catch.club charges a ${cc}% commission plus registration, and its page does not say what the ${cc}% is taken from ${cite("catchclubResolved")}, so the two cannot be put side by side for the same name.`,
            },
            {
              question: "Can I get money back if the catch fails or I lose the auction?",
              answer: `Nothing is charged at catch.club, DropCatch, Dynadot or Park.io when the catch fails. catch.club's prefund stays in your account and losing bidders pay nothing. Park.io refunds account credit with a ${val("parkio.creditRefundFeePct")}% fee. DropCatch's and Dynadot's refund terms are ${NOT_VERIFIED}.`,
            },
            {
              question: "Why are the SnapNames, NameJet and GoDaddy rows blank rather than filled in?",
              answer: "Their own sites returned HTTP 403 to our requests on December 3, 2026, and we did not bypass the block. Figures for them in third-party comparison tables are not official pages, so this post leaves their price, charge timing, auction rules and refunds blank.",
            },
          ],
        },
      ],
      sources: [
        "catchclubResolved",
        "catchclubHowItWorks",
        "dropcatchBackorders",
        "dropcatchAuctions",
        "dynadotBackorderService",
        "dynadotPlaceBackorder",
        "dynadotBackorderAuction",
        "dynadotBackorderList",
        "parkioPricing",
        "parkioHome",
        "parkioFaq",
        "snapnamesFaq",
        "namejetHome",
        "godaddyBackorder",
        "nsqBackorder",
        "nsqDropCatching",
        "icannExpiryFaq",
        "coRegistrarGuide",
        "nicIoTerms",
      ],
    };
  },
};
