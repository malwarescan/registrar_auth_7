// Decision post: an owner whose domain just expired. Every price and day count
// is read from data/blog/facts.json through the store.
const { val, usd, range, dynadotPrice, restoreMultiple, cite, SOURCES } = require("../store");

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "domain-expired-what-to-do-today",
  title: "Your domain just expired: what to do today, and what waiting costs",
  description:
    "Renew an expired .com inside the registrar's grace window at the regular price; after deletion, restoring costs far more and pending delete ends all options. Day counts and prices from registrar and registry pages.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-03",
  status: "approved",
  critic: { date: "2026-12-03", passes: 5, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 5)" },
  approval: { by: "site owner (in chat: \"publish all of them now\")", date: "2026-12-03" },
  evidence: {
    trigger:
      "Owners of a just-expired name need one rule and its deadlines. The site's guides explain the expiry lifecycle for buyers (server/guides/guide-content.js) but carry no restore prices and no registrar-by-registrar day counts for owners.",
    numbers: [
      { label: "Dynadot .com renew / restore", value: "$11.62 / $100.92", source: "https://www.dynadot.com/domain/tlds", date: "2026-12-03" },
      { label: "Cloudflare redemption window", value: "days 41-70 after expiry", source: "https://developers.cloudflare.com/registrar/faq/", date: "2026-12-03" },
      { label: "Porkbun deletion window", value: "35-45 days after expiry", source: "https://kb.porkbun.com/article/37-what-happens-after-a-domain-expires", date: "2026-12-03" },
      { label: "Registrars compared in the expiry timeline table this post links", value: "21", source: "https://dropcatchguide.com/registrar-expiry-timelines", date: "2026-12-12" },
    ],
    rejectedAlternatives: [
      { option: "Quote restore fees from reseller blogs and forums", why: "Not official pages; the brief allows registry, registrar and ICANN pages only." },
      { option: "Publish one typical restore fee for all registrars", why: "No official page publishes one; each registrar lists its own (Dynadot per extension, Cloudflare and Enom on their own pages)." },
      { option: "Quote a NameSilo restore fee from community posts", why: "Not official pages; the table shows only fees a source we could read states." },
    ],
    artifacts: ["data/blog/facts.json", "data/blog/sources.json", "https://www.dynadot.com/domain/tlds"],
  },
  build() {
    const com = dynadotPrice("com");
    const net = dynadotPrice("net");
    const org = dynadotPrice("org");
    const io = dynadotPrice("io");
    const co = dynadotPrice("co");
    const rgp = val("icann.rgpDays");
    const pd = val("icann.pendingDeleteDays");
    const nsDay = val("namesilo.renewBeforeDay");
    const [porkListFrom] = val("porkbun.auctionListDays");
    const priceRow = (tld, price) => [`.${tld}`, usd(price.renew), usd(price.restore), `${restoreMultiple(tld)}x`, tld === "io" ? "Not verified" : "No restore possible", usd(price.register)];

    return {
      lead: [
        `Renew an expired .com inside your registrar's renewal window, which can close before the name is deleted: before day ${nsDay} at NameSilo, and at Porkbun before an auction bid, possible from day ${porkListFrom}. Dynadot, Namecheap, NameSilo and Porkbun state that renewing in that window costs the regular price (${usd(com.renew)} at Dynadot; NameSilo says "standard rates" on days ${range("namesilo.standardRateDays")} ${cite("namesiloExpiryProcess")}), while restoring a .com from the ${rgp}-day redemption after deletion costs ${usd(com.restore)} at Dynadot, ${restoreMultiple("com")} times as much. After redemption come ${pd} days of pending delete, when nobody can restore it.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "What to do with an expired name, by extension, registrar and phase",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com, .net or .org at Cloudflare, days ${range("cloudflare.graceDays")} or ${range("cloudflare.suspensionDays")} after expiry`,
              "Renew in the Cloudflare dashboard now",
              `Cloudflare lists days ${range("cloudflare.graceDays")} as grace and days ${range("cloudflare.suspensionDays")} as suspension, and renewal works in both ${cite("cloudflareFaq")}`,
              "The primary payment method on the account",
            ],
            [
              `.com at NameSilo, days 1-${nsDay - 1} after expiry`,
              `Renew before day ${nsDay}; renewing cancels any NameSilo expired-domain auction for the name`,
              `For most domains NameSilo lets the registrant renew up to, and not including, day ${nsDay}. Its auctions run from day ${val("namesilo.auctionDays")[0]} to day ${val("namesilo.auctionDays")[1]}, so from day ${nsDay} the auction continues without you and the top bidder gets the domain ${cite("namesiloFaq")}`,
              "The expiry date shown in your NameSilo account",
            ],
            [
              `.com at Porkbun, before day ${porkListFrom} after expiry`,
              "Renew at the normal price before an auction bid arrives",
              `Porkbun may queue the name for auction around day ${val("porkbun.auctionQueueDay")} and list it on days ${range("porkbun.auctionListDays")}; you can renew it only until it receives a bid ${cite("porkbunExpiry")}`,
              "That the domain is still in your Porkbun account",
            ],
            [
              `.com at Dynadot, days 1-${val("dynadot.graceDays")} after expiry`,
              `Renew at ${usd(com.renew)}`,
              `Dynadot's grace period is typically ${val("dynadot.graceDays")} days at the regular renewal price ${cite("dynadotRestore")}, and lists the .com renewal at ${usd(com.renew)} ${cite("dynadotTlds")}`,
              "Account credit or the card the renewal will charge",
            ],
            [
              `.com, .net or .org in the ${rgp}-day redemption period`,
              `Restore through the registrar that deleted it; at Dynadot ${usd(com.restore)} for .com, ${usd(net.restore)} for .net, ${usd(org.restore)} for .org`,
              `ICANN requires all gTLD registries except sponsored ones to offer ${rgp} days of redemption after deletion ${cite("icannErrp")}, as NameSilo's question page on redemption fees also notes ${cite("nsqRedemptionFees", "NameSilo's question page on comparing redemption fees")}; Dynadot states every restore includes a one-year renewal ${cite("dynadotRestore")}`,
              "RDAP or ICANN Lookup shows `redemption period`, not `pending delete`",
            ],
            [
              `.co in its ${val("co.rgpDays")}-day redemption period, or .io in redemption, at Dynadot`,
              `Restore at ${usd(co.restore)} for .co or ${usd(io.restore)} for .io`,
              `Dynadot's pricing page lists both restore prices ${cite("dynadotTlds")}; the .CO Registry publishes a ${val("co.rgpDays")}-day redemption and ${val("co.pendingDeleteDays")}-day pending delete ${cite("coRegistrarGuide")}`,
              "For .io, ask the registrar how many redemption days remain",
            ],
            [
              `.com, .net or .org in the ${pd}-day pending delete`,
              "Stop trying to restore; backorder the name or register it after the drop",
              `ICANN: after redemption the name sits ${pd} days in pendingDelete, then is released first come, first served ${cite("icannExpiryFaq")}`,
              "RDAP or ICANN Lookup shows `pending delete`",
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        { type: "p", text: "Five inputs settle the answer. You can read the first four from your registrar account or from ICANN Lookup in a few minutes. For .io and .co, which are not in the IANA RDAP bootstrap file, ICANN Lookup may show no status, so use the registrar account." },
        {
          type: "list",
          items: [
            `**Extension.** .com, .net and .org fall under ICANN's Expired Registration Recovery Policy, which is written for gTLDs ${cite("icannErrp")}. The .CO Registry sets .co's rules: a ${val("co.autoRenewGraceDays")}-day auto-renew grace period between registry and registrar (your registrar's own renewal window can be shorter), ${val("co.rgpDays")} days of redemption and ${val("co.pendingDeleteDays")} days of pending delete ${cite("coRegistrarGuide")}. Porkbun notes a .co may stop resolving right after expiry ${cite("porkbunExpiry")}. For .io and .ai, renew before the expiry date and ask the registrar for its timeline ${cite("nicIoTerms")} ${cite("nicAiFaq")}.`,
            "**Registrar.** Each registrar sets its own grace window before it deletes the name; the registration record names the registrar.",
            "**Days since expiry.** Count from the expiry date in your registrar account.",
            "**Current status.** `redemption period` means you can still restore; `pending delete` means you cannot.",
            `**What the name is worth to you.** Compare it with the restore price, for example ${usd(com.restore)} for a .com at Dynadot ${cite("dynadotTlds")}.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from expiry day to the drop" },
        {
          type: "list",
          ordered: true,
          items: [
            `**Day 0, the expiry date.** Look the name up in ICANN Lookup ${cite("icannLookup")} (for .io and .co, in your registrar account) and note the registrar and the status.`,
            `**Days 1-${val("dynadot.graceDays")}, renew now.** Dynadot and Namecheap state the regular renewal price for about ${val("namecheap.graceDays")} days ${cite("dynadotRestore")} ${cite("namecheapGrace")}. NameSilo allows renewal before day ${nsDay} ${cite("namesiloFaq")} and Cloudflare through day ${val("cloudflare.suspensionDays")[1]} ${cite("cloudflareFaq")}; check the grace-period price shown before you confirm. At Porkbun, renew at the normal price before day ${porkListFrom}, when an auction listing can start ${cite("porkbunExpiry")}.`,
            `**Deletion day.** NameSilo's auctions run to day ${val("namesilo.auctionDays")[1]} ${cite("namesiloFaq")}; Porkbun typically deletes on days ${range("porkbun.deleteDays")} ${cite("porkbunExpiry")}; Cloudflare's redemption covers days ${range("cloudflare.redemptionDays")} ${cite("cloudflareFaq")}. From deletion you have ${rgp} days ${cite("icannErrp")} to restore through the same registrar (Porkbun handles it through support, Cloudflare in the dashboard).`,
            `**Days ${rgp + 1}-${rgp + pd} after deletion, pending delete.** For ${pd} days ${cite("icannExpiryFaq")} no restore or renewal is possible ${cite("cloudflareFaq")}.`,
            `**After the drop.** The name is open to anyone, first come, first served, and drop-catching services race for it. Namecheap says names are normally released ${range("namecheap.releaseDays")} days after expiry ${cite("namecheapRedemptionFee")}.`,
          ],
        },

        { type: "h2", id: "cost-by-day", text: "What acting costs on each day" },
        { type: "p", text: "Dynadot's pricing page lists a restore price per extension, next to its renewal price. These are its regular account prices for one year, for names held at Dynadot; your registrar's prices will differ." },
        {
          type: "table",
          caption: `Dynadot regular prices, one year of the name, by phase ${cite("dynadotTlds")}`,
          columns: ["Extension", "Days 1-30, renew", "Redemption, restore", "Restore vs renew", "Pending delete", "After the drop, register (if nobody catches it)"],
          rows: [priceRow("com", com), priceRow("net", net), priceRow("org", org), priceRow("io", io), priceRow("co", co)],
        },
        {
          type: "p",
          text: `The multiple is lowest on .io (${restoreMultiple("io")}x) because its renewal is already ${usd(io.renew)}. Cloudflare's price list shows a ${usd(val("cloudflare.restoreCom"))} .com restore ${cite("cloudflarePricing")}, charged separately from the renewal and shown before you confirm ${cite("cloudflareFaq")}; Enom lists ${usd(val("enom.restoreCom"))} plus a renewal ${cite("enomRedemption")}. Namecheap adds a ${usd(val("namecheap.icannFee"))} ICANN fee for gTLDs to its redemption price ${cite("namecheapGrace")}, and Porkbun charges the renewal fee plus a registry-set redemption fee ${cite("porkbunExpiry")}. ${"[The registrar expiry timeline table]"}(${SOURCES.dropcatchguideTimelines.url}) compares the .com restore fee and renewal window at ${Number(module.exports.evidence.numbers.find((item) => item.source.startsWith("https://dropcatchguide.com/")).value)} registrars.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**An auction bid.** At Porkbun, once the name receives a bid on days ${range("porkbun.auctionListDays")} you can no longer renew it ${cite("porkbunExpiry")}. At NameSilo, renewing before day ${nsDay} cancels the auction; from day ${nsDay} to day ${val("namesilo.auctionDays")[1]} it runs without you ${cite("namesiloFaq")}.`,
            `**A .co name after October 1, 2026.** The .CO Registry's Expired Domain Policy bars registrars from auctioning or transferring an expired .co without the registry's written authorization; your right to renew or restore is unchanged ${cite("coExpiredPolicy")}.`,
            `**A .uk name at Cloudflare.** It cannot use the standard redemption process, but Cloudflare renews it without a restore fee up to ${val("cloudflare.ukRenewDays")} days after expiry ${cite("cloudflareFaq")}.`,
            `**A restore already underway.** \`pending restore\` means the registrar has asked the registry to restore the name; it goes back to \`redemption period\` if the paperwork is not filed ${cite("icannEpp")}.`,
            `**Your price tier.** The Dynadot table shows regular account prices; its page also lists other account tiers ${cite("dynadotTlds")}.`,
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Is renewing in the grace period cheaper than restoring from redemption?",
              answer: `Yes. Dynadot charges ${usd(com.renew)} to renew a .com in its grace period and ${usd(com.restore)} to restore it from redemption, a restore that includes one year. Porkbun and Namecheap also charge the regular renewal price during grace and add a redemption fee after deletion, but neither page states that fee's amount.`,
            },
            {
              question: "Can someone else buy my expired .com before I renew it?",
              answer: `Yes, in a registrar auction before deletion. At NameSilo, renewing before day ${nsDay} cancels the auction, but from day ${nsDay} to day ${val("namesilo.auctionDays")[1]} it can sell without you. At Porkbun you can renew until a bid lands on days ${range("porkbun.auctionListDays")}. After deletion, only you can restore it during the ${rgp}-day redemption.`,
            },
            {
              question: "Does an expired .co follow the same timeline as an expired .com?",
              answer: `The day counts match after deletion, but the rules come from different places. A .com follows ICANN's ERRP: ${rgp} days of redemption, then ${pd} of pending delete. The .CO Registry publishes ${val("co.rgpDays")} and ${val("co.pendingDeleteDays")} days too, and since October 1, 2026 bars registrar auctions of expired .co names without its authorization.`,
            },
            {
              question: "What happens to an expired .io or .ai name?",
              answer: "Namecheap says both follow its general domain life cycle. Ask your registrar for its expiry, redemption and pending-delete days, and renew before the expiry date rather than counting on a grace period.",
            },
            {
              question: "Can I transfer a .com to another registrar while it is in redemption?",
              answer: `No. Under ICANN's ERRP, during the ${rgp}-day redemption of a .com, .net or .org the registry must block transfers and disable the domain's DNS ${cite("icannErrp", "ICANN's ERRP")}. Restore it through the registrar that deleted it first ${cite("nsqTransferRedemption", "NameSilo's redemption transfer question page")}. For .io and .ai, ask your registrar.`,
            },
          ],
        },
      ],
      sources: [
        "icannErrp",
        "icannExpiryFaq",
        "icannEpp",
        "icannLookup",
        "coRegistrarGuide",
        "coExpiredPolicy",
        "nicIoTerms",
        "nicAiFaq",
        "cloudflareFaq",
        "cloudflarePricing",
        "enomRedemption",
        "dropcatchguideTimelines",
        "dynadotRestore",
        "dynadotTlds",
        "namecheapGrace",
        "namecheapRedemptionFee",
        "namesiloFaq",
        "namesiloExpiryProcess",
        "nsqRedemptionFees",
        "nsqTransferRedemption",
        "porkbunExpiry",
      ],
    };
  },
};
