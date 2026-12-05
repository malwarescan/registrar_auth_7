// Decision post: buying an expired domain. Auction figures are recomputed from
// data/namesilo-auctions-snapshot.json (fetched 2026-11-04) through the store;
// day counts, payment and delivery terms come from data/blog/facts.json.
const { val, usd, range, dynadotPrice, auctionSnapshotSummary, cite } = require("../store");

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const longDate = (iso) => LONG_DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** "November 5-8, 2026" for two dates in the same month. */
function dateSpan(from, to) {
  const [month, day] = longDate(from).replace(",", "").split(" ");
  return `${month} ${day}-${Number(to.slice(8, 10))}, ${to.slice(0, 4)}`;
}
/** "29,089" */
const n = (value) => Number(value).toLocaleString("en-US");
/** "$2,000.00" */
const usdc = (amount) => `$${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "buying-an-expired-domain-auctions-age-spam",
  title: "Buying an expired domain: where they're auctioned, which listings had a bid hours to days before closing, and when Google treats one as spam",
  description:
    "An expired name may first go to an auction run by or for its registrar, then to a backorder or plain registration after it drops. Among 29,089 NameSilo expired-domain auctions ending November 5-8, 2026 that its API returned on November 4, 314 (1.1%) had a bid when fetched: 0.1% of names created in 2025, which were 88.5% of listings, and 29.6% of those created before 2015. Google's expired domain abuse policy, quoted.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-04",
  status: "approved",
  // namesilo.com is the primary source for rules this post states, so its NameSilo and catch.club sources are live links.
  linkOwner: true,
  critic: { date: "2026-12-04", passes: 17, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 17)" },
  approval: { by: "site owner (in chat: \"ok continue\" / \"work autonomously\")", date: "2026-12-04" },
  evidence: {
    trigger:
      "Search Console prompts with no sourced answer on the site: \"how to buy expired domains\" (650 impressions), \"how to find expired domains with backlinks\" (470), \"are expired domains good for seo?\" (386), \"if a domain expires can i buy it\" (354), \"where to buy expired domains\" (315), \"where to buy aged domains\" (119), \"are domain auctions safe?\" (139). Existing posts cover the expiry timeline and backorders, not registrar auctions, listing age or Google's policy (recommendations.md rec 1, 2026-12-04).",
    numbers: [
      { label: "Listings in the snapshot after the site's category filter", value: "29089", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-04" },
      { label: "Listings with any bid at fetch time", value: "314", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-04" },
      { label: "Listings created in 2025", value: "25747 (88.5%)", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-04" },
      { label: "Auction end dates in the snapshot", value: "2026-11-05 to 2026-11-08", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-05" },
      { label: "Last auction end date in the snapshot", value: "2026-11-08", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-08" },
      { label: "Google spam policies page, last updated", value: "2026-11-23", source: "https://developers.google.com/search/docs/essentials/spam-policies", date: "2026-11-23" },
    ],
    rejectedAlternatives: [
      { option: "Refresh the snapshot from NameSilo's public marketplace pages", why: "The marketplace and auction listing pages returned HTTP 403 on 2026-12-04; we did not bypass it, so the November 4, 2026 snapshot stays, dated." },
      { option: "Report what the names sold for", why: "The snapshot holds bids at fetch time, before the auctions closed; final prices are not in it and no official page we could read publishes them." },
      { option: "Recommend backlink tools or quote backlink counts", why: "Backlink data comes from third-party crawlers, not official registrar or registry pages." },
      { option: "Say expired domains help or hurt rankings", why: "Google's spam policies page defines expired domain abuse but states no ranking benefit or penalty for expired domains as such." },
    ],
    artifacts: ["data/namesilo-auctions-snapshot.json", "data/blog/facts.json", "https://developers.google.com/search/docs/essentials/spam-policies"],
  },
  build() {
    const a = auctionSnapshotSummary();
    const [nsFrom, nsTo] = val("namesilo.auctionDays");
    const lastRenewDay = val("namesilo.renewBeforeDay") - 1;
    const rgp = val("icann.rgpDays");
    const pd = val("icann.pendingDeleteDays");
    const snapDate = longDate(a.fetchedDate);
    const { latest, middle, old } = a.years;
    const opening = usd(a.commonOpening);
    const dyDays = val("dynadot.expiredAuctionDays");
    const dyPay = val("dynadot.expiredPayHours");
    const dyDeliver = val("dynadot.expiredDeliveryDays");
    const dyLock = val("dynadot.auctionLockDays");
    const dyDepositPct = val("dynadot.expiredDepositPct");
    const dyDepositAt = usdc(val("dynadot.expiredDepositThreshold"));
    const dyMinSpend = usd(val("dynadot.expiredMinSpend"));
    const abuse = val("google.expiredDomainAbuse");
    const consequence = val("google.spamConsequence");
    /** "0.0%" would hide a nonzero count, so rates that round to zero print as "under 0.1%". */
    const rate = (withBid, value) => (withBid > 0 && Number(value) === 0 ? "under 0.1%" : `${value}%`);
    const tldRow = (entry) => [`.${entry.tld}`, n(entry.count), `${entry.share}%`, n(entry.withBid), rate(entry.withBid, entry.bidRate)];
    const yearRow = (band, label) => [label, n(band.count), `${band.share}%`, n(band.withBid), rate(band.withBid, band.bidRate)];

    return {
      lead: [
        `This post covers three routes to an expired domain, in this order: at an expired-domain auction run by or for the registrar before deletion (days ${nsFrom}-${nsTo} after expiry at NameSilo; days ${range("porkbun.auctionListDays")} at a third-party venue Porkbun may list it with), by a backorder at the drop (for .com and other gTLDs, ${rgp} days of redemption and ${pd} of pending delete after deletion), or by ordinary registration if nobody catches it. Among the ${n(a.total)} NameSilo expired-domain auctions ending ${dateSpan(a.endFirst, a.endLast)} that its API returned on ${snapDate} (${n(a.excluded)} gambling, adult and other filtered names excluded), ${a.withBid} (${a.bidRate}%) had a bid when we fetched them, up to ${a.daysToLastEnd} days before they closed: ${latest.bidRate}% of names created in ${a.latestYear}, which were ${latest.share}% of listings, against ${old.bidRate}% of the ${n(old.count)} created before 2015 (within .com alone, ${a.comYears.latest.bidRate}% against ${a.comYears.old.bidRate}%). Google's spam policies call buying an expired domain primarily to rank low-value content "expired domain abuse".`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "Where an expired name can be bought, by registrar, phase and day",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com at NameSilo, days ${nsFrom}-${nsTo} after expiry`,
              `Bid in NameSilo's expired-domain auction; the owner can still renew through day ${lastRenewDay}, which cancels the auction`,
              `NameSilo's FAQ: auctions run from day ${nsFrom} until day ${nsTo}, the registrant may renew up to but not including day ${val("namesilo.renewBeforeDay")}, and the highest bidder pays the ${val("namesilo.auctionWinnerPays")} ${cite("namesiloFaq")}`,
              "The registrar named in the name's RDAP record, and your bid range: account balance plus any credit limit, minus your other open bids",
            ],
            [
              `.com at Porkbun, days ${range("porkbun.auctionListDays")} after expiry`,
              "Look for it at a third-party auction; Porkbun's page does not name the venue",
              `Porkbun: from about day ${val("porkbun.auctionQueueDay")} a name may be queued for third-party auction, and from days ${range("porkbun.auctionListDays")} it may be listed; the owner can renew until it receives a bid ${cite("porkbunExpiry")}`,
              "Porkbun's page gives no way to see whether a name is queued; later, a `redemption period` status in RDAP means the name was deleted",
            ],
            [
              `.com at Dynadot, past its grace renewal period (Dynadot's own auctions run ${dyDays} days; partner auctions run longer)`,
              "Bid in Dynadot's expired auction",
              `Dynadot: the highest bidder pays the ${val("dynadot.expiredWinnerPays")} within ${dyPay} hours; the name reaches that bidder's account in about ${dyDeliver} days, then sits in Auction Lock for about ${dyLock} days ${cite("dynadotExpiredAuction")}`,
              `At least ${dyMinSpend} of account spending to bid; a ${dyDepositPct}% deposit on bids of ${dyDepositAt} or more`,
            ],
            [
              `.com in \`redemption period\` (${rgp} days) or \`pending delete\` (${pd} days)`,
              "Place a backorder; the [backorder service comparison](/blog/which-backorder-service-to-use) covers each service's charge",
              `ICANN: during redemption the registrar that deleted it can restore it at the request of the registrant at expiration ${cite("icannErrp")}; after ${pd} days of pendingDelete it is released first come, first served ${cite("icannExpiryFaq")}`,
              "The status itself, as in the [RDAP status walkthrough](/blog/should-you-backorder-check-rdap-status)",
            ],
            [
              `.com released after the ${pd}-day pending delete and not caught`,
              "Register it at any registrar at the regular price",
              `ICANN's expiry FAQ: released names are available first come, first served ${cite("icannExpiryFaq")}`,
              "That a search at a registrar shows it as available",
            ],
            [
              `Expired .com sold or priced for its age (for scale: ${n(a.com.old)} of ${n(a.com.count)} .com listings at NameSilo on ${snapDate} were created before 2015)`,
              "Read the `registration` date in RDAP before paying for age",
              `${a.com.latestShare}% of the snapshot's .com listings, and ${latest.share}% of all listings, were created in ${a.latestYear} ${cite("auctionSnapshot")}. NameSilo's FAQ says an auction win leaves the creation date unchanged ${cite("namesiloFaq")} ${cite("nsqExpiredAuction")}, so an old date can carry through earlier expired-auction sales; it does not show that one owner or one site held the name throughout`,
              "The `registration` event in the name's RDAP record",
            ],
            [
              "Expired .com bought for its backlinks, to publish on from day 1",
              "Do not buy it to rank low-value pages; that is the practice Google's policy names",
              `Google Search Central: "${abuse}" Its listed examples include casino content on a former elementary school site ${cite("googleSpamPolicies")}`,
              "What the name's previous site published, against what you plan to publish",
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            "**The name's registrar and phase.** The RDAP record names the registrar and shows the status; the registrar decides whether there is an auction before deletion.",
            "**Its creation date.** The RDAP `registration` event is the creation date of the current registration; compare it with whatever age a listing claims.",
            `**Your ceiling.** The bid plus a 1-year renewal at NameSilo ${cite("namesiloFaq")}, or the winning bid plus the renewal fee at Dynadot ${cite("dynadotExpiredAuction")}; NameSilo also sets a maximum bid on every expired auction.`,
            `**How you pay.** NameSilo's FAQ says both that bidding needs account funds covering bid plus renewal ${cite("nsqExpiredAuction")} (we could not verify its renewal price; the pricing page returned HTTP 403) and that the bid range can include a credit limit; at the win it falls back to card, then PayPal, and if all fail you do not win. The FAQ does not say how these fit together, so keep funds covering your top bid plus renewal; Dynadot needs ${dyMinSpend} of account spending and a ${dyDepositPct}% deposit on bids of ${dyDepositAt} or more ${cite("dynadotExpiredAuction")}.`,
            `**What you will publish.** Google's expired domain abuse policy turns on why the name was bought and whether the new content gives users value ${cite("googleSpamPolicies")}.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from finding the name to owning it" },
        {
          type: "list",
          ordered: true,
          items: [
            "**First, look the name up in RDAP (any day).** Note the registrar, the `status` values, and the `registration` and `expiration` dates.",
            `**Find the auction for the registrar in the record.** NameSilo: days ${nsFrom}-${nsTo} after expiry, with account funds covering the bid plus a 1-year renewal before you bid ${cite("namesiloFaq")}. Porkbun: it may be listed on days ${range("porkbun.auctionListDays")}, at a third-party venue it does not name ${cite("porkbunExpiry")}. Dynadot: after its grace renewal period, for ${dyDays} days, with ${dyMinSpend} of account spending ${cite("dynadotExpiredAuction")}.`,
            `**While the owner can renew, the auction can be cancelled.** At NameSilo the owner can renew through day ${lastRenewDay}, and a renewal cancels the auction with a notice to bidders ${cite("namesiloFaq")}; at Porkbun the owner can renew until the name receives a bid ${cite("porkbunExpiry")}.`,
            `**When the auction ends, pay.** NameSilo deducts bid plus renewal from ${val("namesilo.auctionPayOrder")}; if all fail, you do not win ${cite("namesiloFaq")}. Dynadot gives ${dyPay} hours to pay ${cite("dynadotExpiredAuction")}.`,
            `**After payment, receive the name.** NameSilo moves it to your account with the creation date unchanged ${cite("nsqExpiredAuction")} and states no timeline ${cite("namesiloFaq")}; Dynadot delivers in about ${dyDeliver} days, then applies Auction Lock for about ${dyLock} days ${cite("dynadotExpiredAuction")}.`,
            `**If the name is not renewed or sold, wait out ${rgp} days of redemption and ${pd} of pending delete.** Those are ICANN's periods for gTLDs other than sponsored ones ${cite("icannErrp")} ${cite("icannExpiryFaq")}. Place a backorder during either phase, or register it yourself once it is released.`,
            `**Day 1 of use, publish for users.** A name bought and repurposed mainly to rank content with little or no value to users falls under Google's expired domain abuse policy ${cite("googleSpamPolicies")}.`,
          ],
        },

        { type: "h2", id: "what-the-auction-data-shows", text: "What the auction snapshot shows: bids, opening price, age and extensions" },
        {
          type: "p",
          text: `We fetched NameSilo's active expired-domain auctions through its listAuctions API, which needs a NameSilo account API key, on ${snapDate}: ${n(a.fetched)} listings, of which our category filter removed ${n(a.excluded)} (gambling, adult, piracy, typosquat, drug and test names), leaving ${n(a.total)}, scheduled to end ${dateSpan(a.endFirst, a.endLast)} ${cite("auctionSnapshot")}. Every listing returned ends in that ${a.daysToLastEnd - a.daysToFirstEnd + 1}-day span; if NameSilo's FAQ timing holds (auctions end on day ${nsTo} ${cite("namesiloFaq")}), these were around days ${nsTo - a.daysToLastEnd}-${nsTo - a.daysToFirstEnd} at fetch, and auctions ending later should also have been open, but the API returned none, and we cannot tell whether it limits results to auctions near their close. Bids are as of the fetch, before the auctions closed, so the snapshot shows interest, not final prices. We have not re-fetched since; the public marketplace page returned HTTP 403 to us on December 4, 2026 ${cite("namesiloMarketplace")}, so all figures are as of ${snapDate}.`,
        },
        {
          type: "table",
          caption: `NameSilo expired-domain auction listings by creation year of the current registration, snapshot of ${snapDate} ${cite("auctionSnapshot")}`,
          columns: ["Created (current registration)", "Listings", "Share of listings", "With any bid", "Bid rate"],
          rows: [yearRow(latest, latest.label), yearRow(middle, middle.label), yearRow(old, `Before 2015 (oldest ${a.oldest})`), ["All listings", n(a.total), "All", n(a.withBid), `${a.bidRate}%`]],
        },
        {
          type: "p",
          text: `The ${n(latest.count)} names from ${a.latestYear} were all created in ${a.latestMonths.length === 2 ? "September or October" : a.latestMonths.join(", ")} ${a.latestYear}, about a year before these auctions. Of the ${n(old.count)} names created before 2015, ${n(a.com.old)} were .com, so the age gap partly reflects the extension mix; within .com alone, ${n(a.comYears.latest.withBid)} of ${n(a.comYears.latest.count)} created in ${a.latestYear} had a bid (${a.comYears.latest.bidRate}%), ${n(a.comYears.middle.withBid)} of ${n(a.comYears.middle.count)} created 2015-${a.latestYear - 1} (${a.comYears.middle.bidRate}%) and ${n(a.comYears.old.withBid)} of ${n(a.comYears.old.count)} created before 2015 (${a.comYears.old.bidRate}%) ${cite("auctionSnapshot")}.`,
        },
        {
          type: "table",
          caption: `The five most-listed extensions, snapshot of ${snapDate} (${a.tldCount} extensions in all) ${cite("auctionSnapshot")}`,
          columns: ["Extension", "Listings", "Share of listings", "With any bid", "Bid rate"],
          rows: a.tlds.slice(0, 5).map(tldRow),
        },
        {
          type: "table",
          caption: `What a winning bidder pays, by channel (snapshot of ${snapDate} and each registrar's own pages)`,
          columns: ["Channel", "Opening price or charge to place", "What you pay", "Payment and delivery"],
          rows: [
            [
              "NameSilo expired-domain auction",
              `${opening} on ${n(a.commonOpeningCount)} of ${n(a.total)} listings ${cite("auctionSnapshot")}`,
              `Your bid plus a 1-year renewal (NameSilo's renewal price: Not verified, its pricing page returned HTTP 403); every auction has a maximum bid ${cite("namesiloFaq")}`,
              `Deducted from ${val("namesilo.auctionPayOrder")} ${cite("namesiloFaq")}; the name moves to your account, creation date unchanged ${cite("nsqExpiredAuction")}`,
            ],
            [
              "Dynadot expired auction",
              "Not verified",
              `Your ${val("dynadot.expiredWinnerPays")}; a ${dyDepositPct}% deposit on bids of ${dyDepositAt} or more ${cite("dynadotExpiredAuction")}`,
              `Pay within ${dyPay} hours; in your account in about ${dyDeliver} days ${cite("dynadotExpiredAuction")}; if it is not added, Dynadot says your account is ${val("dynadot.expiredNotAddedCredit")} ${cite("dynadotExpiredAuctionsHelp")}`,
            ],
            [
              "DropCatch public auction, when several DropCatch backorders meet on one caught name",
              `Nothing charged to place the backorder ${cite("dropcatchBackorders")}`,
              `The ${val("dropcatch.proxyRule")}, in an auction open to any verified DropCatch user ${cite("dropcatchAuctions")}`,
              `Pay within ${val("dropcatch.payDays")} days; verification can take up to ${val("dropcatch.verifyHours")} hours before you can bid ${cite("dropcatchAuctions")}; delivered to your NameBright account as soon as payment is taken ${cite("dropcatchBackorders")}`,
            ],
            ["Backorder at the drop", `Nothing charged at placement at DropCatch and Dynadot (Park.io also charges only on a catch, but does not list .com); catch.club needs a prefunded balance covering its fee and registration ${cite("catchclubResolved")}`, `Each service's charge, only if it catches the name ${cite("dropcatchBackorders")} ${cite("dynadotPlaceBackorder")} ${cite("parkioPricing")}`, "See the [backorder service comparison](/blog/which-backorder-service-to-use)"],
            ["Registration after release", "Not an auction", `The registration price, for example ${usd(dynadotPrice("com").register)} for .com at Dynadot ${cite("dynadotTlds")}`, "Immediate, at the registrar you register with"],
          ],
        },
        {
          type: "p",
          text: `At fetch time ${a.bidStillAtOpening} of the ${a.withBid} listings with a bid were still at the ${opening} opening price, ${a.multiBid} had two or more bids, and the highest current bid was ${usd(a.topBid.amount)} on ${a.topBid.domain} (${a.topBid.bids} bids, created ${a.topBid.createdYear}), with its auction still open ${cite("auctionSnapshot")}.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**A newer snapshot.** These figures cover ${n(a.total)} listings ending ${dateSpan(a.endFirst, a.endLast)} at one registrar; another week or registrar can show a different bid rate and age mix, and so can auctions earlier in their window, which this snapshot does not contain ${cite("auctionSnapshot")}.`,
            `**The owner renews.** Through day ${lastRenewDay} at NameSilo a renewal cancels the auction, whatever you bid ${cite("namesiloFaq")}.`,
            "**Final prices.** The snapshot stops before the auctions closed; a closing price can be higher than the bid we recorded, and the share of listings with any bid can rise before the close.",
            `**A policy change at Google.** The spam policies page we quote was last updated November 23, 2026 ${cite("googleSpamPolicies")}; recheck the expired domain abuse section before relying on it.`,
            `**A different registrar.** Auction timing, payment and delivery differ: Dynadot runs its own expired auctions ${cite("dynadotExpiredAuction")}, and Porkbun says names may go to a third-party auction it does not name ${cite("porkbunExpiry")}.`,
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Are expired domains good for SEO?",
              answer: `Google's spam policies page does not say whether an expired domain helps rankings; it calls buying one "primarily to manipulate search rankings by hosting content that provides little to no value to users" expired domain abuse, and states: "${consequence}" ${cite("googleSpamPolicies")}`,
            },
            {
              question: "How do you find expired domains with backlinks, and does the auction list show them?",
              answer: "This post does not cover finding backlink data, which comes from third-party crawlers, not registrar pages. Our snapshot kept six fields from NameSilo's auction API, none of them link data; we did not record the full response. Its marketplace page returned HTTP 403 to us, so we cannot say what that page shows.",
            },
            {
              question: "Are domain auctions safe, and who holds the money?",
              answer: `You pay through your account at the registrar: NameSilo charges funds, then card, then PayPal, and moves the name to your account; Dynadot gives ${dyPay} hours to pay, delivers in about ${dyDeliver} days and credits the full amount if the name is not added. NameSilo's FAQ states no delivery timeline and mentions no escrow; Porkbun's venue terms are not stated.`,
            },
            {
              question: "If a domain expires, can I buy it right away or only after it drops?",
              answer: `Not right away. Where the registrar auctions expired names, you can bid: from day ${nsFrom} at NameSilo (the owner can renew through day ${lastRenewDay}), days ${range("porkbun.auctionListDays")} if Porkbun lists it with a third party, or after grace at Dynadot. Otherwise it is deleted (Porkbun: typically days ${range("porkbun.deleteDays")} after expiry) and drops after ${rgp} days of redemption and ${pd} of pending delete.`,
            },
            {
              question: "Where do you buy aged domains, and are the auctioned ones actually old?",
              answer: `Among the NameSilo expired auctions ending ${dateSpan(a.endFirst, a.endLast)} that we fetched, older names were rare: ${n(old.count)} of ${n(a.total)} listings (${old.share}%) were created before 2015, ${n(a.com.old)} of them .com, against ${latest.share}% created in ${a.latestYear}. ${old.withBid} of those older listings (${old.bidRate}%) had a bid at fetch time. We did not check other venues' age mix; read the RDAP registration date.`,
            },
          ],
        },
      ],
      sources: [
        "auctionSnapshot",
        "namesiloMarketplace",
        "namesiloFaq",
        "nsqExpiredAuction",
        "dynadotExpiredAuction",
        "dynadotExpiredAuctionsHelp",
        "dynadotTlds",
        "porkbunExpiry",
        "icannErrp",
        "icannExpiryFaq",
        "catchclubResolved",
        "dropcatchBackorders",
        "dropcatchAuctions",
        "dynadotPlaceBackorder",
        "parkioPricing",
        "googleSpamPolicies",
      ],
    };
  },
};
