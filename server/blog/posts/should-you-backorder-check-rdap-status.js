// Decision post: whether to backorder a name, read from its RDAP status.
// Sample figures are recomputed from data/blog/rdap-sample-2026-12-03.json.
const { val, usd, range, dynadotPrice, rdapSummary, cite } = require("../store");

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const longDate = (iso) => LONG_DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** "November 5-8, 2026" for two dates in the same month. */
function dateSpan(from, to) {
  const [month, day] = longDate(from).replace(",", "").split(" ");
  return `${month} ${day}-${Number(to.slice(8, 10))}, ${to.slice(0, 4)}`;
}

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "should-you-backorder-check-rdap-status",
  title: "Should you backorder this name? Check its RDAP status first",
  description:
    "A .com in redemption period or pending delete is at most 35 days from the drop; a renewed one will not drop. How to read RDAP status, with 54 real lookups of expired auction names.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-03",
  status: "approved",
  critic: { date: "2026-12-04", passes: 17, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 3 on 2026-12-03; new first lead sentence of 2026-12-04 re-checked, clean on pass 17)" },
  approval: { by: "site owner (in chat: \"publish all of them now\")", date: "2026-12-03" },
  evidence: {
    trigger:
      "Backorder buyers ask whether a name will actually drop. The site's hub guide lists EPP status meanings but not how to query RDAP, what the JSON shows, or what real expired names looked like a month after their auctions ended.",
    numbers: [
      { label: "RDAP sample size (.com names from the auction snapshot)", value: "54", source: "data/blog/rdap-sample-2026-12-03.json", date: "2026-12-03" },
      { label: "Sample names in redemption period", value: "50", source: "data/blog/rdap-sample-2026-12-03.json", date: "2026-12-03" },
      { label: "Days from expiry to last changed, redemption names", value: "39-42", source: "data/blog/rdap-sample-2026-12-03.json", date: "2026-12-03" },
      { label: "Extensions in the IANA RDAP bootstrap file", value: "1205", source: "https://data.iana.org/rdap/dns.json", date: "2026-12-02" },
    ],
    rejectedAlternatives: [
      { option: "Give a probability that a name in redemption drops", why: "No official source publishes one and our sample of 54 names from one registrar cannot support a rate." },
      { option: "Use third-party WHOIS aggregators for status", why: "Not official; the IANA bootstrap file points to each registry's own RDAP server." },
      { option: "Look up .io and .co names through guessed RDAP endpoints", why: "Neither is in the IANA bootstrap file; guessing a server would not be an official source." },
    ],
    artifacts: ["data/blog/rdap-sample-2026-12-03.json", "data/namesilo-auctions-snapshot.json", "https://data.iana.org/rdap/dns.json"],
  },
  build() {
    const s = rdapSummary();
    const rgp = val("icann.rgpDays");
    const pd = val("icann.pendingDeleteDays");
    const total = rgp + pd;
    const [nsFrom, nsTo] = val("namesilo.auctionDays");
    const ex = s.example;
    const exampleJson = JSON.stringify(
      {
        status: ex.rdapStatus,
        events: [
          { eventAction: "registration", eventDate: ex.registration },
          { eventAction: "expiration", eventDate: ex.expiration },
          { eventAction: "last changed", eventDate: ex.lastChanged },
        ],
      },
      null,
      2
    );

    return {
      lead: [
        `An expired .com cannot be registered right away at any registrar: it stays registered until deleted and drops only after the redemption and pending-delete periods, and before deletion its registrar may auction it (NameSilo on days ${nsFrom}-${nsTo} after expiry, cancelled if the owner renews by day ${val("namesilo.renewBeforeDay") - 1}; Porkbun possibly at a third-party auction on days ${range("porkbun.auctionListDays")}). Backorder a .com once its RDAP status reads \`redemption period\` or \`pending delete\`: from deletion it has ${rgp} days of redemption, when the registrar that deleted it can restore it at the request of the registrant at expiration, then ${pd} days of pending delete before it drops. In a sample of ${s.total} expired .com names from NameSilo auctions that ended ${dateSpan(s.auctionEndFirst, s.auctionEndLast)}, our lookups on ${longDate(s.queriedDate)} found ${s.redemption} in \`redemption period\` and ${s.renewed} with a ${s.renewedExpiryYears.join(", ")} expiry, renewed or sold at auction before deletion, which no backorder can catch.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: `What a name's RDAP status means for a backorder, by extension and phase; status names per ${cite("rfc8056")}`,
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com showing \`auto renew period\` or \`client hold\`, inside the registrar's window (NameSilo: auction days ${nsFrom}-${nsTo})`,
              "Look for the name in the current registrar's expired-domain auction; a backorder only acts later, at the drop",
              `ICANN: autoRenewPeriod is the grace period after the registry renewed the name automatically ${cite("icannEpp")}. At NameSilo the owner can renew through day ${val("namesilo.renewBeforeDay") - 1} and auctions run to day ${nsTo} ${cite("namesiloFaq")}`,
              "The registrar named in the RDAP record",
            ],
            [
              `.com showing \`redemption period\` (${rgp} days)`,
              "Place a backorder now",
              `ICANN ERRP: ${rgp} days of redemption after deletion for gTLDs other than sponsored ones, when the registrar that deleted it can restore it at the request of the registrant at expiration ${cite("icannErrp")}. ICANN's expiry FAQ: then ${pd} days of pendingDelete and release ${cite("icannExpiryFaq")}`,
              `The \`status\` value itself; \`last changed\` is not labeled as the deletion date (in our sample it fell ${s.gapMin}-${s.gapMax} days after expiry)`,
            ],
            [
              `.com showing \`pending restore\` during the ${rgp}-day redemption`,
              "Keep the backorder; none of the four services named here charges when a catch fails",
              `ICANN: the registrar has asked to restore the name and must file documentation, frequently within ${val("icann.pendingRestoreDays")} days; if not filed, it returns to redemptionPeriod ${cite("icannEpp")}`,
              `The status again within about ${val("icann.pendingRestoreDays")} days`,
            ],
            [
              `.com showing \`pending delete\` (${pd} days)`,
              "Backorder now if the service still accepts it; each service's cutoff before the drop is Not verified",
              `ICANN's expiry FAQ: after ${pd} days in pendingDelete the name is released first come, first served ${cite("icannExpiryFaq")}. A name in final pendingDelete cannot use the ordinary transfer or restore process ${cite("nsqPendingDeleteTransfer")}`,
              "That the service you pick backorders .com",
            ],
            [
              `.com whose \`expiration\` moved a year ahead (to ${s.renewedExpiryYears.join(", ")} in our sample), with no redemption status`,
              "Do not backorder; the name was renewed or sold before deletion",
              `In our sample, ${s.renewed} of ${s.total} names showed a ${s.renewedExpiryYears.join(", ")} expiry and no redemption status ${cite("rdapSample")}. Whoever wins a NameSilo expired-domain auction also pays a 1-year renewal ${cite("namesiloFaq")}, so RDAP cannot tell an owner renewal from an auction sale`,
              "The `expiration` event date",
            ],
            [
              `.co after expiry, under the registry policy in effect since October 1, 2026`,
              "Expect no registrar auction without registry authorization; backorder for the drop",
              `.co is a ccTLD outside ERRP. The .CO registrar guide lists a ${val("co.autoRenewGraceDays")}-day auto-renew grace, then ${val("co.rgpDays")} days of redemption and ${val("co.pendingDeleteDays")} of pending delete ${cite("coRegistrarGuide")}; the Expired Domain Policy allows backorders that act after deletion ${cite("coExpiredPolicy")}`,
              "Status at the registrar or the .CO Registry: .co is not in the IANA RDAP bootstrap file",
            ],
            [
              ".io or .ai, from day 1 after expiry",
              "Check status through the registrar or the registry's lookup and treat the drop date as unknown",
              `The .io and .ai registry pages we read state no expiry, redemption or pending-delete periods (Not verified) ${cite("nicIoTerms")} ${cite("nicAiFaq")}; .io is not in the IANA RDAP bootstrap file, .ai is ${cite("ianaBootstrap")}`,
              `Which services backorder it: Park.io lists ${val("parkio.extensions")} among its extensions ${cite("parkioHome")} (${usd(val("parkio.price"))} per domain, registration included ${cite("parkioPricing")}); .ai support is Not verified`,
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            "**The name and its extension.** The extension decides which registry's RDAP server answers and which expiry rules apply.",
            `**Its RDAP \`status\` values.** RFC 8056 maps EPP codes to RDAP text ${cite("rfc8056")}: redemptionPeriod is \`redemption period\`, pendingDelete is \`pending delete\`, pendingRestore is \`pending restore\`, autoRenewPeriod is \`auto renew period\`, clientHold is \`client hold\`.`,
            "**Its `expiration` and `last changed` events.** A future expiration with no redemption status means the name was renewed or sold before deletion, so this expiry will not lead to a drop.",
            "**The registrar.** It runs the expired-domain auction, if any, before deletion.",
            "**Your ceiling.** What you will pay if you are the only backorder, and whether you will bid if others backordered too.",
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from lookup to drop" },
        {
          type: "list",
          ordered: true,
          items: [
            `**Day 0, find the server.** Look up the extension in IANA's RDAP bootstrap file, which listed ${val("rdap.bootstrapTldCount")} extensions on December 2, 2026 ${cite("ianaBootstrap")}. .com points to \`rdap.verisign.com/com/v1/\` ${cite("verisignRdap")}; .ai is listed; .io and .co are not.`,
            "**Day 0, query the name.** Request `domain/{name}` from that server and read `status` and `events`; the excerpt below is one real response.",
            `**Days 1-${rgp} after deletion, redemption.** Place the backorder. For a .com, the drop comes no more than ${total} days after deletion ${cite("icannErrp")} ${cite("icannExpiryFaq")}, unless the name is restored first.`,
            "**Every few days, recheck.** `pending restore` means the registrar has asked to restore it; it returns to `redemption period` if the restore is not completed. An expiration a year ahead with no redemption status means the name was renewed or sold before deletion, so this expiry will not lead to a drop.",
            `**Days ${rgp + 1}-${total} after deletion, pending delete.** ${pd} days remain ${cite("icannExpiryFaq")}; place the backorder now if the service still accepts it (each service's cutoff is Not verified).`,
            `**The drop.** If more than one person backordered at the service that catches it, it goes to auction: DropCatch ${range("dropcatch.auctionDays")} days ${cite("dropcatchAuctions")}, catch.club typically ${range("catchclub.auctionDays")} days ${cite("catchclubResolved")}, Dynadot ${range("dynadot.backorderAuctionDays")} days ${cite("dynadotBackorderAuction")}.`,
          ],
        },
        {
          type: "code",
          caption: `Excerpt of the Verisign RDAP response for ${ex.domain}, ${longDate(s.queriedDate)} (status and three events)`,
          language: "json",
          code: exampleJson,
        },
        {
          type: "p",
          text: `RDAP does not label the deletion date. In this sample \`last changed\` fell ${s.gapMin}-${s.gapMax} days after expiry ${cite("rdapSample")}, around the end of NameSilo's day-${nsTo} auction window, but treating it as the deletion date is an assumption, so recheck the status rather than counting days.`,
        },

        { type: "h2", id: "cost-by-day", text: "What acting costs at each phase" },
        {
          type: "table",
          caption: `What a buyer pays to act on an expiring .com, by phase (fees from each service's own pages; phase lengths per ${cite("icannErrp")})`,
          columns: ["Phase", "Days", "How you act", "What you pay"],
          rows: [
            ["Registrar window (NameSilo)", `Days ${nsFrom}-${nsTo} after expiry`, "Bid in NameSilo's expired-domain auction", `Your ${val("namesilo.auctionWinnerPays")} ${cite("namesiloFaq")}`],
            ["Redemption", `${rgp} days from deletion`, "Place a backorder", "Nothing to place at DropCatch or Dynadot; catch.club needs a prefunded balance covering the fee and registration, which stays yours if the catch fails"],
            ["Pending delete", `${pd} days ${cite("icannExpiryFaq")}`, "Place or keep a backorder", "Same as redemption"],
            ["Drop, you are the only backorder", "Drop day", "The service registers it for you", `catch.club: ${val("catchclub.commission")}% commission plus registration ${cite("catchclubResolved")}. DropCatch: Not verified ${cite("dropcatchBackorders")}. Dynadot: Not verified`],
            ["Drop, several backorders", "Auction after the drop", "Bid against other backorder holders", "Your winning bid; at catch.club plus registration and the commission"],
            ["Drop, nobody catches it", "After the drop", "Register it yourself", `The registration price, for example ${usd(dynadotPrice("com").register)} for .com at Dynadot ${cite("dynadotTlds")}`],
          ],
        },
        { type: "p", text: "DropCatch says its price depends on the TLD and includes the first-year registration; we have not verified a current figure on an official DropCatch page." },
        { type: "p", text: `Park.io is left out of this table because its extension list does not include .com ${cite("parkioHome")}. For the extensions it lists, such as .io and .co, it charges ${usd(val("parkio.price"))} per domain with registration included, and only if you get the domain ${cite("parkioPricing")}.` },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**The name is restored.** Any time in a .com's ${rgp} days of redemption ${cite("icannErrp")}, which turns the status to \`pending restore\` and then back to an active name ${cite("icannEpp")}.`,
            "**A registrar sale before deletion.** A name sold in the registrar's own auction never reaches the drop.",
            "**A rival catcher.** Several services race for the same name at the drop; a backorder is a bet on one of them.",
            `**A different registrar.** Our ${s.total} names were all at NameSilo ${cite("rdapSample")}. Porkbun typically deletes on days ${range("porkbun.deleteDays")} ${cite("porkbunExpiry")} and Cloudflare's redemption covers days ${range("cloudflare.redemptionDays")} ${cite("cloudflareFaq")}, so the timing can differ at other registrars; rely on the status, not the day count.`,
            "**A .co exception.** The .CO Registry can authorize a registrar activity its policy otherwise bars.",
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "What is the difference between client hold and redemption period?",
              answer: "`client hold` means the registrar told the registry to keep the name out of DNS, which ICANN says is usually for a legal dispute, non-payment or a coming deletion; on its own it is not a deletion. `redemption period` means the registrar has deleted the name, and that registrar can restore it at the request of the registrant at expiration.",
            },
            {
              question: "Does a backorder cost anything if the owner renews?",
              answer: "Not at DropCatch, Dynadot, Park.io or catch.club: each charges only when it catches the name. catch.club does ask you to prefund enough to cover its fee and the registration cost, and that balance stays in your account if the catch fails.",
            },
            {
              question: "Why can't I find .io or .co in the RDAP bootstrap file?",
              answer: `IANA's file published December 2, 2026 lists ${val("rdap.bootstrapTldCount")} extensions ${cite("ianaBootstrap", "IANA's bootstrap file")}, including .com and .ai but not .io or .co. Without a listed server, check those names through the registrar or the registry's own lookup instead of a guessed RDAP address.`,
            },
            {
              question: "Is a .com in redemption period certain to drop?",
              answer: `No. The registrar that deleted it can restore it at the request of the registrant at expiration during a .com's ${rgp} days of redemption ${cite("icannErrp", "ICANN's ERRP")}; only the ${pd}-day pending delete that follows is final, because no restore is possible then ${cite("nsqRenewVsRestore")}. Even after the drop, another service may catch it first.`,
            },
          ],
        },
      ],
      sources: [
        "ianaBootstrap",
        "verisignRdap",
        "rfc8056",
        "icannEpp",
        "icannErrp",
        "icannExpiryFaq",
        "coExpiredPolicy",
        "coRegistrarGuide",
        "nicIoTerms",
        "nicAiFaq",
        "namesiloFaq",
        "porkbunExpiry",
        "cloudflareFaq",
        "dropcatchBackorders",
        "dropcatchAuctions",
        "catchclubResolved",
        "parkioPricing",
        "parkioHome",
        "dynadotBackorderAuction",
        "dynadotTlds",
        "auctionSnapshot",
        "rdapSample",
        "dynadotPlaceBackorder",
        "nsqPendingDeleteTransfer",
        "nsqRenewVsRestore",
      ],
    };
  },
};
