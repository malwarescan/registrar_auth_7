// Decision post: which source to watch to spot an expiring name, and how many
// days' warning each gives. Timelines come from data/blog/facts.json, the
// auction-close and deletion days from the December 3 RDAP sample, and the
// RDAP and DNS observations from data/blog/rdap-dns-check-2026-12-04.json.
const { val, usd, range, dynadotPrice, rdapSummary, auctionSnapshotSummary, dnsCheckSummary, warningWindows, cite } = require("../store");

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const longDate = (iso) => LONG_DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** "December 14-18, 2026" for two dates in the same month. */
function dateSpan(from, to) {
  const [month, day] = longDate(from).replace(",", "").split(" ");
  return `${month} ${day}-${Number(to.slice(8, 10))}, ${to.slice(0, 4)}`;
}
const n = (value) => Number(value).toLocaleString("en-US");

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "find-expiring-domains-before-they-drop",
  title: "Finding expiring domains before they drop: registrar auction lists, RDAP status or ICANN zone files, and how many days' warning each gives",
  description:
    "A .com's deletion gives 35 days' warning before it can be registered again: RDAP shows redemption period and the name leaves the .com zone. Registrar expired-auction lists come earlier but sell the name before deletion; ICANN's free CZDS zone files cover gTLDs only.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-04",
  status: "approved",
  critic: { date: "2026-12-05", passes: 15, result: "CLEAN on pass 13 (skeptical HN critic, 6 categories; scope narrowed after pass 12). Lead shortened afterwards and re-checked in passes 14-15; each found one missing condition, fixed in the lead (backorder framing, auction only if listed)" },
  approval: { by: "site owner (in chat: \"approve and publish\")", date: "2026-12-05" },
  evidence: {
    trigger:
      "Searchers ask how to find expiring or expired domains and whether zone files help. Generic answers list tools without saying which event each source reveals or on which day after expiry, and the site's existing posts answer the zone-file question in one FAQ only.",
    numbers: [
      { label: "Redemption names absent from .com DNS (NXDOMAIN) while RDAP listed nameservers, of 5 checked", value: "5", source: "data/blog/rdap-dns-check-2026-12-04.json", date: "2026-12-04" },
      { label: "Computed: warning from deletion to release, gTLD (30 + 5)", value: "35", source: "https://www.icann.org/en/resources/registrars/consensus-policies/errp", date: "2026-12-04" },
      { label: "Computed: release day after expiry for the 50 sample redemption names (deletion day 39-42 + 35)", value: "74-77", source: "data/blog/rdap-sample-2026-12-03.json", date: "2026-12-03" },
      { label: "CZDS: fee, minimum access term, downloads per 24 hours", value: "0 / 3 months / 1", source: "https://itp.cdn.icann.org/en/files/registry-agreements/base-registry-agreement-21-01-2024-en.html", date: "2026-12-04" },
      { label: "NameSilo expired-domain auctions returned by its API on November 4, 2026 (fetched / kept after filtering)", value: "29990 / 29089", source: "data/namesilo-auctions-snapshot.json", date: "2026-11-04" },
    ],
    rejectedAlternatives: [
      { option: "Refresh the NameSilo auction snapshot through its API", why: "No API key was available, and the public marketplace page returned HTTP 403 on 2026-12-04; the November 4 snapshot is used and labelled with its date." },
      { option: "Download two .com zone files through CZDS and diff them", why: "That needs a CZDS account and a registry's approval; the zone-removal rule is shown instead from ERRP's DNS-disabled requirement and from live DNS lookups of 5 names in redemption." },
      { option: "Recommend backlink tools for expiring names", why: "No registry, registrar or ICANN source publishes backlink data; third-party link indexes are outside the verified-source rule." },
    ],
    artifacts: ["data/blog/rdap-dns-check-2026-12-04.json", "data/blog/rdap-sample-2026-12-03.json", "data/namesilo-auctions-snapshot.json", "data/blog/facts.json"],
  },
  build() {
    const rgp = val("icann.rgpDays");
    const pd = val("icann.pendingDeleteDays");
    const w = warningWindows();
    const s = rdapSummary();
    const c = dnsCheckSummary();
    const a = auctionSnapshotSummary();
    const czdsFee = usd(val("czds.fee"));
    const czdsMonths = val("czds.minTermMonths");
    const [validFrom, validTo] = val("czds.validityDays");
    const [ukFrom] = val("uk.redemptionDays");
    const ukDrop = val("uk.dropDay");
    const parkio = usd(val("parkio.price"));
    const comRegister = usd(dynadotPrice("com").register);
    const [cfRedFrom] = val("cloudflare.redemptionDays");

    return {
      lead: [
        `For a backorder, a .com's deletion is the signal: it then has ${rgp} days of redemption and ${pd} of pending delete, so it can be registered again ${w.deletionWarn} days after deletion unless the owner restores it. Earlier, the registrar may list the name in its expired-domain auction; bidding there gets it before deletion. ICANN's CZDS zone files are free (${czdsFee}), downloadable once per 24 hours, and cover gTLDs only.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "Which source to watch for an expiring name, by extension and day after expiry",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              ".com you are watching, before its expiry date (day 0)",
              `Note its RDAP \`expiration\` date and registrar, then look again when that registrar's own process starts (day ${w.nsFrom} at NameSilo, day ${range("porkbun.auctionListDays").split("-")[0]} at Porkbun, after a grace period of typically ${val("dynadot.graceDays")} days at Dynadot; see the rows below). After expiry, a .com's RDAP expiration can already show the next year, so read \`status\` and \`last changed\` instead`,
              `An expiry date is not a drop date: ICANN's ERRP says registrars may delete at any time after expiry ${cite("icannErrp")}, and in our December 3, 2026 sample ${cite("rdapSample")} ${w.sampleNotDeleted} of ${s.total} names already at a NameSilo auction were not deleted and showed an expiration a year ahead; for ${w.sampleNotDeletedNearClose} of them \`last changed\` fell within hours of the auction close, which fits a sale at auction, though RDAP does not say so`,
              "The registrar in the RDAP record, which runs any auction before deletion",
            ],
            [
              `.com registered at NameSilo, days ${w.nsFrom}-${w.nsTo} after expiry`,
              "Look for it in NameSilo's expired-domain auctions and bid there if it is listed; a backorder cannot act until after deletion",
              `NameSilo's FAQ: auctions run from day ${w.nsFrom} to day ${w.nsTo}, and a renewal by the owner (possible through day ${val("namesilo.renewBeforeDay") - 1}) cancels the auction ${cite("namesiloFaq")}. For the ${w.sampleSize} sample names later deleted, auctions closed on day ${w.closeMin}-${w.closeMax} ${cite("rdapSample")}`,
              "That the listing is still active; the top bidder pays the bid plus a 1-year renewal",
            ],
            [
              `.com registered at Porkbun, days ${range("porkbun.auctionListDays")} after expiry`,
              "Ask Porkbun where it is listed and bid there if it is; a listing is possible, not certain",
              `Porkbun: an expired name may be listed at a third-party auction between days ${range("porkbun.auctionListDays")} and stays renewable until it receives a bid. The venue is Not verified: the Porkbun page we read names none ${cite("porkbunExpiry")}`,
              "That RDAP names Porkbun as the registrar",
            ],
            [
              `.com registered at Dynadot, after its grace renewal period (typically ${val("dynadot.graceDays")} days)`,
              "Look for it in Dynadot's expired-domain auctions and bid there if it is listed",
              `Dynadot: a name goes to expired auction once past its grace renewal period; Dynadot's own auctions run ${val("dynadot.expiredAuctionDays")} days, partner auctions longer, and the top bidder pays the ${val("dynadot.expiredWinnerPays")} ${cite("dynadotExpiredAuction")}`,
              "That RDAP names Dynadot as the registrar",
            ],
            [
              ".com at any other registrar, from day 1 after expiry",
              "Read that registrar's own expiry page for any auction before deletion, then watch RDAP for deletion",
              `Registrars set their own steps before deletion; Cloudflare, for one, starts redemption on day ${cfRedFrom} after expiry ${cite("cloudflareFaq")}`,
              "The registrar named in the RDAP record",
            ],
            [
              `.com showing \`redemption period\`, in the ${rgp} days after deletion`,
              `Place a backorder; the name is released ${w.deletionWarn} days after deletion unless the owner restores it`,
              `ICANN's ERRP: ${rgp} days of redemption with DNS disabled and the status shown in RDAP ${cite("icannErrp")}; ICANN's expiry FAQ: then ${pd} days of pending delete ${cite("icannExpiryFaq")}. On ${longDate(c.queriedDate)}, all ${c.redemption} redemption names we checked were missing from .com DNS ${cite("rdapDnsCheck")}`,
              `RDAP \`status\`, not \`nameservers\`: all ${c.redemptionWithRdapNs} still listed nameservers. The steps are in the [RDAP status guide](/blog/should-you-backorder-check-rdap-status)`,
            ],
            [
              `.com in \`pending delete\`, the last ${pd} days`,
              "Backorder now, if the service still accepts orders",
              `ICANN's expiry FAQ: after ${pd} days in pendingDelete the name is released first come, first served ${cite("icannExpiryFaq")}`,
              `The service's cutoff, such as DropCatch's ${val("dropcatch.cutoffUtc")} cutoff for .com on drop day ${cite("dropcatchBackorders")}; services are compared in the [backorder service comparison](/blog/which-backorder-service-to-use)`,
            ],
            [
              "A gTLD listed in CZDS, such as .com, checking every name each day (one download per 24 hours)",
              "Request the zone file through ICANN's CZDS and compare each day's file with the previous one",
              `The base gTLD and .com registry agreements require access for any Internet user at ${czdsFee}, for at least ${czdsMonths} months ${cite("icannBaseRa")} ${cite("icannComRa")}, with one download per 24 hours ${cite("czdsTerms")}. A deleted name leaves the zone because the registry must disable its DNS during redemption ${cite("icannErrp")}`,
              `That the registry approves the request (it can deny it) ${cite("icannCzds")}, and that the terms bar any marketing use of the data`,
            ],
            [
              `.uk, from day ${ukFrom} after expiry`,
              "Read Nominet's public daily drop list",
              `Nominet lists names from day ${ukFrom} with a potential drop date; Nominet already labels days ${ukFrom}-${val("uk.redemptionDays")[1]} \`pendingDelete\`, unlike the gTLD meaning. Renewal closes on day ${val("uk.redemptionDays")[1]}, so the day-${ukDrop} drop becomes certain then: up to ${w.ukWarn} days' notice of a possible drop ${cite("nominetDropLists")} ${cite("nominetExpiry")}`,
              "The name's `drop_time` on the list",
            ],
            [
              ".co, from day 1 after expiry",
              `Place a backorder ahead of time with a service that covers .co, since no public source in this guide shows a third party when a .co is deleted. Since ${longDate(val("co.expiredPolicyEffective"))}, registrars may not auction an expired .co without the registry's written authorization`,
              `The .CO Registry: up to ${val("co.autoRenewGraceDays")} days of auto-renew grace, then ${val("co.rgpDays")} days of redemption and ${val("co.pendingDeleteDays")} of pending delete after deletion ${cite("coRegistrarGuide")}; backorders that act after deletion are allowed ${cite("coExpiredPolicy")}. There is no CZDS file for .co, and it is not in IANA's RDAP bootstrap file ${cite("ianaBootstrap")}`,
              `Park.io lists .co at ${parkio} per domain, registration included ${cite("parkioPricing")}. Details are in the [redemption period by extension](/blog/redemption-period-by-extension) guide`,
            ],
            [
              ".io or .ai, from day 1 after expiry",
              "Treat the drop date as unknown and ask the registry or a backorder service that covers the extension",
              `Neither has a CZDS file ${cite("czdsPortal")}, and the .io and .ai registry pages we read state no redemption or pending-delete periods (Not verified). .io is not in IANA's RDAP bootstrap file; .ai is ${cite("ianaBootstrap")}`,
              `Coverage: Park.io's list includes .io (${parkio} per domain) but not .ai ${cite("parkioHome")}`,
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            `**Before deletion or at the drop.** A registrar's expired-domain auction sells the name before it is deleted (at NameSilo by day ${w.nsTo}). RDAP's \`redemption period\` announces a drop ${w.deletionWarn} days ahead ${cite("icannErrp")} ${cite("icannExpiryFaq")}, and zone-file removal ${w.zoneWarn}-${w.deletionWarn}. They are different events, and a name sold at auction never reaches the drop. If the name is in a registrar auction you can bid in, bidding is the only way to buy it through the registrar before deletion (the other route is the owner, who can renew through day ${val("namesilo.renewBeforeDay") - 1} at NameSilo); waiting for the drop accepts that another bidder may take it first, or that a competing catch service wins the drop. If a listing has no bid in its last days, it often reached redemption in our one-week, one-registrar sample (${w.sampleNoBidRedemption} of the ${w.sampleNoBid} sampled .com listings with no bid when fetched did; ${w.sampleNoBid - w.sampleNoBidRedemption} with no bid were not deleted, and only ${w.sampleWithBid} had a bid, too few to say whether a bid predicts a sale ${cite("rdapSample")}), so a backorder is a real alternative. Weigh it against the auction price: in the November 4, 2026 snapshot, ${n(a.commonOpeningCount)} of ${n(a.total)} NameSilo listings opened at ${usd(a.commonOpening)} ${cite("auctionSnapshot")}, and the top bidder also pays a 1-year renewal whose price is not verified here (Dynadot's and Porkbun's opening bids are Not verified either). .com backorder prices at DropCatch and Dynadot are also Not verified, and other catch services compete at the drop, so get both quotes before choosing; bid if you need that exact name before deletion.`,
            `**The extension.** For .com and most gTLDs (ERRP exempts sponsored gTLD registries), ERRP fixes the ${rgp}-day redemption period, ICANN's expiry FAQ the ${pd} days of pending delete, and CZDS offers the zone file. Country codes follow their registry's rules, and CZDS does not cover them.`,
            `**How many names.** For a list of a few names, look each one up in RDAP; IANA's bootstrap file names the server for ${val("rdap.bootstrapTldCount")} extensions ${cite("ianaBootstrap")}, though not for .io or .co, which need the registry's own lookup. To find names you did not know about, compare daily zone files: a name present yesterday and missing today has been deleted, put on hold, or left without nameservers by its owner.`,
            `**How much lead time you need.** DropCatch's cutoff for .com is ${val("dropcatch.cutoffUtc")} on drop day ${cite("dropcatchBackorders")}; check each service's cutoff before relying on the last ${w.pendingDeleteWarn} days of \`pending delete\`.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from expiry date to drop day" },
        {
          type: "list",
          ordered: true,
          items: [
            "**Day 0 or earlier, record the basics.** Look up each name in RDAP and note `expiration` and the registrar. The registrar decides whether there is an auction before deletion.",
            `**Days ${w.nsFrom}-${w.nsTo} after expiry, check the registrar's auction.** NameSilo's runs from day ${w.nsFrom} to day ${w.nsTo} by its FAQ, but our one API pull returned only auctions ending in the next few days, which may be a limit of the API rather than of the listing, so recheck before the close; in our sample its auctions closed on day ${w.closeMin}-${w.closeMax} ${cite("rdapSample")}. Porkbun may list a name between days ${range("porkbun.auctionListDays")} ${cite("porkbunExpiry")}. Dynadot sends a name to its expired auction after its grace renewal period (typically ${val("dynadot.graceDays")} days, per ${cite("dynadotRestore").slice(1, -1)}); its own auctions run ${val("dynadot.expiredAuctionDays")} days and partner auctions longer ${cite("dynadotExpiredAuction")}. The [expired-domain buying guide](/blog/buying-an-expired-domain-auctions-age-spam) covers bidding.`,
            `**Deletion day (days ${w.deleteMin}-${w.deleteMax} after expiry at NameSilo in our sample, taking \`last changed\` as the deletion date; day ${cfRedFrom} at Cloudflare; days ${range("porkbun.deleteDays")} at Porkbun), confirm the drop clock.** RDAP shows \`redemption period\`, and the name leaves the zone if it was still delegated. ERRP requires DNS to be interrupted for at least the last ${val("icann.dnsInterruptDays")} days the owner can still renew ${cite("icannErrp")}; a registrar that does this with \`client hold\` removes the name earlier, while parking nameservers keep it in. If you compare zone files, confirm each missing name with one RDAP lookup: \`client hold\`, \`server hold\` or an owner removing all nameservers also keep a name out of DNS without deleting it.`,
            `**Days 0-${rgp - 1} after deletion, place the backorder.** The owner can still restore the name; \`pending restore\` in RDAP means a restore was requested ${cite("icannEpp")}.`,
            `**Days ${rgp}-${w.deletionWarn - 1} after deletion, last chance.** \`pending delete\` lasts ${pd} days and nobody can restore the name ${cite("icannExpiryFaq")}. Check each service's cutoff.`,
            `**Day ${w.deletionWarn} after deletion, the drop.** If no service catches it, anyone can register it at the normal price, such as ${comRegister} for a .com at Dynadot ${cite("dynadotTlds")}.`,
          ],
        },

        { type: "h2", id: "warning-days-by-source", text: "Days of warning by source, computed from registry and registrar timelines" },
        {
          type: "p",
          text: `Day 0 is the expiry date, and day N means N full 24-hour periods after the expiry timestamp in UTC, so a calendar count can come out one day higher. Each warning figure is the gap between the day a source first shows the name and the event it announces, computed from the stored timelines; for registrar auctions it measures the warning before the auction close only. The NameSilo close days come from the ${w.sampleSize} redemption names in our December 3, 2026 sample ${cite("rdapSample")}.`,
        },
        {
          type: "table",
          caption: "When each source first shows an expiring name, what it announces, and how many days ahead",
          columns: ["Source", "First shows the name", "Event it announces", "Days of warning", "Cost to watch or act (sourced)"],
          rows: [
            [
              "RDAP `expiration` date",
              "Any time before day 0",
              "Expiry only; the drop date is unknown until deletion",
              "None for the drop",
              `No account or fee was needed for our queries to Verisign's server ${cite("verisignRdap")}`,
            ],
            [
              "NameSilo expired-domain auction",
              `Day ${w.nsFrom} by NameSilo's FAQ ${cite("namesiloFaq")}; first-listing day not observed`,
              `Auction close: day ${w.closeMin}-${w.closeMax} in our sample, day ${w.nsTo} at the latest`,
              `Up to ${w.nsWarnMin}-${w.nsWarnMax} if listed from day ${w.nsFrom} as the FAQ says (not observed)`,
              "Bid plus a 1-year renewal",
            ],
            [
              "Porkbun's third-party auction",
              `Listing window days ${range("porkbun.auctionListDays")}, per Porkbun`,
              "Auction close; the date is not stated",
              "Not stated",
              "Not verified",
            ],
            [
              "Dynadot expired-domain auction",
              `After the grace renewal period (typically ${val("dynadot.graceDays")} days)`,
              "Auction close",
              `${val("dynadot.expiredAuctionDays")}, Dynadot's stated length for its own auctions (not observed); partner auctions run longer`,
              `The ${val("dynadot.expiredWinnerPays")}`,
            ],
            [
              "RDAP `redemption period`",
              `Deletion day (days ${w.deleteMin}-${w.deleteMax} at NameSilo in our sample, taking \`last changed\` as the deletion date)`,
              `Release (days ${w.releaseMin}-${w.releaseMax} at NameSilo in our sample)`,
              `${w.deletionWarn} ${cite("icannErrp")} ${cite("icannExpiryFaq")}`,
              "Backorder prices vary by service; DropCatch's and Dynadot's are Not verified",
            ],
            [
              "Missing from the daily zone file",
              "The first file cut after deletion, if the registrar kept the name delegated until then",
              "Release",
              `${w.zoneWarn}-${w.deletionWarn}, depending on where the daily cut falls`,
              `CZDS access is ${czdsFee} ${cite("icannBaseRa")}; approval is up to each registry`,
            ],
            [
              "RDAP `pending delete`",
              `Deletion + ${rgp} days`,
              "Release",
              `${w.pendingDeleteWarn}`,
              "As above; a service's cutoff can fall inside these days",
            ],
            [
              "Nominet .uk drop list",
              `Day ${ukFrom}`,
              `Possible drop on day ${ukDrop}, certain once renewal closes on day ${val("uk.redemptionDays")[1]}`,
              `Up to ${w.ukWarn}`,
              `Open to the public, per ${cite("nominetDropLists").slice(1, -1)}`,
            ],
          ],
        },

        {
          type: "p",
          text: `What one registrar list held: NameSilo's listAuctions API returned ${n(a.fetched)} active expired-domain auctions on November 4, 2026 ${cite("auctionSnapshot")}, of which we kept ${n(a.total)} after removing ${n(a.excluded)} gambling, adult, piracy, drug, brand-typosquat and test names (the bid rates below exclude them), all ending ${dateSpan(a.endFirst, a.endLast)}. That is what the API showed on one day, not a daily flow rate. Across all ${a.tldCount} extensions, ${a.bidRate}% of listings had a bid when we fetched them, before the auctions closed (${a.tlds[0].bidRate}% of the ${n(a.tlds[0].count)} .com listings), and ${s.redemption} of the ${s.total} .com names we later looked up (every 100th .com listing) were in redemption rather than sold ${cite("rdapSample")}, so for most sampled .com listings the auction list previewed a deletion, not a sale. The pull returned only auctions ending ${dateSpan(a.endFirst, a.endLast)}, so we could not confirm that names are visible from day ${w.nsFrom}.`,
        },
        { type: "h3", id: "what-the-lookups-showed", text: "What 7 sample .com names showed in RDAP and DNS" },
        {
          type: "p",
          text: `On ${longDate(c.queriedDate)} we queried ${c.total} names from the December 3 sample once each: ${c.redemption} that were in \`redemption period\` and ${c.renewed} whose expiration had moved a year ahead. Each RDAP query went to \`https://rdap.verisign.com/com/v1/domain/{name}\`, and each DNS query asked for NS records through Cloudflare's DNS-over-HTTPS resolver (\`cloudflare-dns.com/dns-query?name={name}&type=NS\`), because this network refused direct queries to the .com servers. Release dates assume \`last changed\` marks the deletion, which RDAP does not label, and that nobody restores the name; day counts use the 24-hour rule above ${cite("rdapDnsCheck")}.`,
        },
        {
          type: "table",
          caption: `RDAP status and .com DNS on ${longDate(c.queriedDate)}, with the computed pending-delete and release dates`,
          columns: ["Name", "Auction closed (day after expiry)", "Last changed (day after expiry)", "RDAP status", ".com DNS", "Pending delete from", "Release if not restored"],
          rows: c.rows.map((row) => [
            row.domain,
            `Day ${row.closeDay}`,
            row.inRedemption ? `Day ${row.deletionDay}` : "Not deleted",
            row.rdapStatus.includes("redemption period") ? "`redemption period`" : "No redemption status; expires 2027",
            row.dnsRcode === "NXDOMAIN" ? `NXDOMAIN (RDAP lists ${row.rdapNameservers.length} nameservers)` : `Resolves (${row.dnsNs.length} NS records)`,
            row.inRedemption ? longDate(row.pendingDeleteFrom) : "None",
            row.inRedemption ? `${longDate(row.releaseOn)} (day ${row.releaseDay} after expiry)` : "None",
          ]),
        },
        {
          type: "p",
          text: `All ${c.redemptionNxdomain} redemption names returned NXDOMAIN, meaning the .com zone does not delegate them, while RDAP still listed nameservers for each; both names whose expiry moved a year ahead resolved. That matches ERRP's rule that the registry must disable DNS during redemption ${cite("icannErrp")}. If the assumptions above hold, these ${c.redemption} names enter \`pending delete\` on ${dateSpan(c.pendingDeleteFirst, c.pendingDeleteLast)} and are released on ${dateSpan(c.releaseFirst, c.releaseLast)}.`,
        },

        { type: "h3", id: "czds-terms", text: "Zone file access through ICANN's CZDS: the terms" },
        {
          type: "list",
          items: [
            `**Who can ask.** The base gTLD registry agreement and the .com registry agreement both require the registry to offer zone file access to ${val("czds.whoCanRequest")}, through a central provider that is ICANN or its designee ${cite("icannBaseRa")} ${cite("icannComRa")}.`,
            `**Who approves.** ${val("czds.registryApproves").replace(/^each/, "Each")}; a TLD can also switch on automatic approval. A registry may reject a requester without correct credentials or one it reasonably believes will break the use terms ${cite("icannCzds")}.`,
            `**Price and term.** ${czdsFee}, for not less than ${czdsMonths} months, renewable. The registry sets the request's validity, between ${validFrom} and ${n(validTo)} days ${cite("czdsRegistryGuide")}.`,
            `**How often.** One download per 24 hours ${cite("czdsTerms")}. Registries give ICANN the zone at least daily, with data committed as close as possible to 00:00:00 UTC ${cite("icannBaseRa")}; the agreements state no update schedule for the user's file beyond that.`,
            "**What the file holds.** The records in the zone used in the public DNS, one per line, in master-file format. It has no expiry date, registrar or status.",
            `**Use limits.** The CZDS terms bar any marketing use of the data and high-volume automated queries to registry or registrar systems ${cite("czdsTerms")}.`,
            `**Which extensions.** Participating gTLDs ${cite("czdsPortal")}; every new gTLD registry must provide zone data ${cite("icannCzds")}. For a TLD not listed in CZDS, the portal says to ask the registry operator for its zone file agreement. Country codes are not covered by these ICANN agreements.`,
          ],
        },

        { type: "h3", id: "common-wrong-answer", text: "Common wrong answer: a name missing from the zone file is free to register" },
        {
          type: "p",
          text: `A zone file lists delegated names, not registered ones. A .com in redemption is still registered for ${rgp} days and then in \`pending delete\` for ${pd}, and only its previous owner can restore it ${cite("icannErrp")}; a name on \`client hold\` or \`server hold\`, or one with no nameservers, is also missing from DNS while still registered. A missing name is a lead to check in RDAP, not an available name.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**A restore during redemption.** If the owner restores a name in the ${rgp} days after deletion, RDAP shows \`pending restore\` ${cite("icannEpp")}, the name returns to the zone, and the ${w.deletionWarn}-day clock stops.`,
            `**A different deletion day.** The registrar picks it: days ${w.deleteMin}-${w.deleteMax} after expiry at NameSilo in our sample (by \`last changed\`), day ${cfRedFrom} at Cloudflare ${cite("cloudflareFaq")}, days ${range("porkbun.deleteDays")} at Porkbun ${cite("porkbunExpiry")}. The release moves with it; the ${w.deletionWarn} days after deletion do not.`,
            `**A newer auction snapshot.** The NameSilo figures are from November 4, 2026 and covered auctions ending ${dateSpan(a.endFirst, a.endLast)} only ${cite("auctionSnapshot")}; the API returned no listings ending later, and we could not re-fetch.`,
            `**Rechecking the ${c.redemption} names after ${longDate(c.releaseLast)}.** If \`last changed\` was not the deletion date, their release dates shift.`,
            "**A registry's own zone file program.** A country-code registry that publishes zone data or a drop list, as Nominet does for .uk, adds a source this table does not have for .io, .co or .ai.",
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Does a zone file warn of a .com drop earlier than RDAP?",
              answer: `Not by ICANN's rules: both change on the deletion day, which a CZDS user sees in the next daily file: ${w.zoneWarn}-${w.deletionWarn} days of warning against RDAP's ${w.deletionWarn}. A registrar that meets ERRP's DNS interruption, required while the owner can still renew, with \`client hold\` removes the name earlier; parking nameservers keep it in. We did not measure how often, so confirm with RDAP.`,
            },
            {
              question: "Is a registrar's expired auction list the same as a drop list?",
              answer: `No. A registrar's list, such as NameSilo's, offers the name for sale before deletion; a drop list, such as Nominet's for .uk, lists names heading for deletion. In one week at one registrar, ${s.redemption} of ${s.total} sampled .com listings from NameSilo's November 4, 2026 list reached redemption unsold: in practice an early lead on a drop, though not a rule for older or contested names.`,
            },
            {
              question: "Can I get the .io, .co or .ai zone file through CZDS?",
              answer: `No. CZDS serves participating gTLDs under ICANN's registry agreements ${cite("czdsPortal", "ICANN's CZDS help")}, and .io, .co and .ai are country codes. .io and .co are also missing from IANA's RDAP bootstrap file, though .ai is listed. Check with the registry or a service such as Park.io, which lists .io and .co but not .ai.`,
            },
            {
              question: "Does a zone file show when a domain expires?",
              answer: "No. Under the registry agreements, the file holds the records in the public DNS zone, such as nameserver records, in master-file format. It has no expiry date, registrar or status field. Expiry dates come from RDAP, one name per query.",
            },
            {
              question: "Is there an official free source that shows the backlinks of expiring domains?",
              answer: "No. Registries, registrars and ICANN publish registration and DNS data, not links between sites. Backlink counts come from third-party crawlers and are outside this guide; the risks of buying a name for its links are covered in the expired-domain buying guide on this site.",
            },
          ],
        },
      ],
      sources: [
        "icannErrp",
        "icannExpiryFaq",
        "icannEpp",
        "icannBaseRa",
        "icannComRa",
        "icannCzds",
        "czdsPortal",
        "czdsTerms",
        "czdsRegistryGuide",
        "ianaBootstrap",
        "verisignRdap",
        "rdapDnsCheck",
        "rdapSample",
        "auctionSnapshot",
        "namesiloFaq",
        "namesiloMarketplace",
        "porkbunExpiry",
        "dynadotExpiredAuction",
        "dynadotRestore",
        "dynadotTlds",
        "cloudflareFaq",
        "nominetExpiry",
        "nominetDropLists",
        "dropcatchBackorders",
        "parkioPricing",
        "parkioHome",
        "coRegistrarGuide",
        "coExpiredPolicy",
      ],
    };
  },
};
