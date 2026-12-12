// Decision post: how long an expired name can still be recovered, and when it
// becomes registrable, by extension. Every day count and price is read from
// data/blog/facts.json; the registry pages behind .uk, .de and .eu were read
// on 2026-12-04; .ca, .io and .ai cells stay blank (no registry page we could read states them).
const { val, usd, range, dynadotPrice, NOT_VERIFIED, cite, SOURCES } = require("../store");

/** Plain inline link to the cross-site timeline table (a listed source of this post). */
const timelineLink = (text) => `[${text}](${SOURCES.dropcatchguideTimelines.url})`;

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "redemption-period-by-extension",
  title: "How long is the redemption period? 30 days for .com, and the registry rules for .uk, .de, .eu and .co",
  description:
    "ICANN's 30-day redemption and 5-day pending delete cover .com, .net and .org only. A .uk is renewable for 90 days after expiry and drops on day 95; a .de gets a free 30-day grace period after deletion; a .eu renews automatically unless deleted.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-04",
  status: "approved",
  critic: { date: "2026-12-04", passes: 4, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 4)" },
  approval: { by: "site owner (in chat: \"approve all deploy everything\")", date: "2026-12-04" },
  evidence: {
    trigger:
      "Searchers ask how long the redemption period is and get one answer, 30 days, which is ICANN's rule for gTLDs. Country-code registries set their own timelines, and the site's existing posts cover the gTLD steps but leave .uk, .de and .eu out and .io and .ai blank.",
    numbers: [
      { label: ".uk renewable until / drop day, days after expiry", value: "90 / 95", source: "https://registrars.nominet.uk/uk-namespace/new-domain-expiry-process-and-introduction-of-drop-lists-for-uk/", date: "2026-12-04" },
      { label: ".de Redemption Grace Period after deletion", value: "30 days", source: "https://www.denic.de/en/products/de-domains/deletion/redemption-grace-period/", date: "2026-12-04" },
      { label: ".eu tacit renewal period", value: "1 year", source: "https://cdn.eurid.eu/assets/terms_and_conditions-2.pdf", date: "2026-12-04" },
      { label: "Computed: latest .co restore day (45 + 30)", value: "75", source: "https://registry.co/registrar-guide", date: "2026-12-04" },
      { label: "Computed: .co drop day if the registrar deletes on day 45, the last day of the registry auto-renew grace (45 + 30 + 5)", value: "80", source: "https://registry.co/registrar-guide (45-day auto-renew grace, 30-day redemption, 5-day pending delete)", date: "2026-12-03" },
      { label: "Registrars compared in the expiry timeline table this post links (grace, redemption, .com restore fee per registrar)", value: "21", source: "https://dropcatchguide.com/registrar-expiry-timelines", date: "2026-12-12" },
      { label: "Cloudflare .com restore fee, renewal charged separately", value: "40.00", source: "https://pricing.registrar.cloudflare.com/ (saved browser capture)", date: "2026-12-10" },
      { label: "Enom .com redemption recovery fee, plus a minimum one-year renewal", value: "250.00", source: "https://support.enom.com/support/solutions/articles/201000065327", date: "2026-12-12" },
    ],
    rejectedAlternatives: [
      { option: "Quote .eu's 40-day quarantine from search snippets", why: "EURid's help-centre page returned HTTP 403; the cell stays blank rather than coming from a snippet." },
      { option: "Quote .ca's redemption period from registrar or reseller pages", why: "Only the registry's own page counts for a registry timeline, and CIRA's pages returned HTTP 403." },
      { option: "Apply Identity Digital's generic 30 + 5 day registry grace periods to .ai", why: "That help article does not name .ai, so it is not applied to .ai." },
    ],
    artifacts: ["data/blog/facts.json", "data/blog/sources.json", "new-sites/dropcatchguide.com-data/facts-longtail/longtail-2026-12-12.json"],
  },
  build() {
    const rgp = val("icann.rgpDays");
    const pd = val("icann.pendingDeleteDays");
    const gtldDrop = rgp + pd;
    const ukGrace = val("uk.expiryGraceDays");
    const ukRedemption = val("uk.redemptionDays");
    const ukPd = val("uk.pendingDeleteDays");
    const ukDrop = val("uk.dropDay");
    const deRgp = val("de.rgpDays");
    const coGrace = val("co.autoRenewGraceDays");
    const coRgp = val("co.rgpDays");
    const coPd = val("co.pendingDeleteDays");
    const coMaxDrop = coGrace + coRgp + coPd;
    const euYears = val("eu.tacitRenewal");
    const com = dynadotPrice("com");
    const co = dynadotPrice("co");
    const io = dynadotPrice("io");
    const [cfRedFrom] = val("cloudflare.redemptionDays");
    const cfPdTo = val("cloudflare.pendingDeleteDays")[1];
    // 101domain and Cloudflare are named together for the same day count; fail if they diverge.
    if (val("cloudflare.suspensionDays")[1] !== val("onezeroone.graceDays")) throw new Error("redemption-period-by-extension: update the registrar sentence");
    const registrarCount = Number(module.exports.evidence.numbers.find((item) => item.source.startsWith("https://dropcatchguide.com/")).value);

    return {
      lead: [
        `A .com, .net or .org gets ${rgp} days of redemption after the registrar deletes it, then ${pd} days of pending delete, so it can be registered again ${gtldDrop} days after deletion; that is ICANN's rule and it covers gTLDs only. A .uk can be renewed for ${ukRedemption[1]} days after expiry and drops on day ${ukDrop} at a time Nominet publishes, a .de gets a ${deRgp}-day redemption grace period that starts at deletion (DENIC charges nothing for it, though the provider may), and a .eu renews automatically at expiry unless the registrar deletes it first. The restore fee is each registrar's own: across ${registrarCount} registrars, the listed .com fee runs from ${usd(val("cloudflare.restoreCom"))} at Cloudflare ${cite("cloudflarePricing")} to ${usd(val("enom.restoreCom"))} at Enom ${cite("enomRedemption")}, both with the renewal on top; ${timelineLink("the registrar expiry timeline table")} lists all of them.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "What to do with a lapsed name, by extension and by day, from each registry's own rules",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com, .net or .org deleted by the registrar, days 1-${rgp} of redemption`,
              `Restore it through the registrar that deleted it; Dynadot charges ${usd(com.restore)} for a .com ${cite("dynadotTlds")}. The registrar-by-registrar steps are in the [expired-domain walkthrough](/blog/domain-expired-what-to-do-today)`,
              `ICANN's ERRP requires ${rgp} days of redemption after deletion at gTLD registries other than sponsored ones; it is written for gTLDs, not country codes ${cite("icannErrp")}. NameSilo's question page on redemption fees reads the same ${rgp}-day rule from section 3.1 ${cite("nsqRedemptionFees")}`,
              "RDAP or ICANN Lookup shows `redemption period`",
            ],
            [
              `.com, .net or .org in the ${pd}-day pending delete`,
              `Nobody can restore it now; a buyer can backorder it, since it is released ${gtldDrop} days after deletion`,
              `ICANN: after redemption the name spends ${pd} days in pendingDelete, then is released first come, first served ${cite("icannExpiryFaq")}; final pendingDelete cannot be restored ${cite("nsqRenewVsRestore")}`,
              "RDAP or ICANN Lookup shows `pending delete`",
            ],
            [
              `.uk, days ${ukGrace[0]}-${ukGrace[1]} after expiry`,
              "Renew through your registrar; the website and email still work",
              `Nominet's expiry grace period runs from expiry to day ${ukGrace[1]}: fully operational and available to renew ${cite("nominetExpiry")}`,
              "The expiry date in your registrar account",
            ],
            [
              `.uk, days ${ukRedemption[0]}-${ukRedemption[1]} after expiry`,
              "Renew now; it is a renewal, not a restore",
              `Nominet calls days ${ukRedemption[0]}-${ukRedemption[1]} its redemption grace period: the name does not resolve but is still available to renew ${cite("nominetExpiry")}. Cloudflare renews a .uk without a restore fee up to day ${val("cloudflare.ukRenewDays")} ${cite("cloudflareFaq")}`,
              `Whether the name is on Nominet's public drop list (Nominet also emails a suspension notice on day ${val("uk.suspensionDay")}, but some registrars opt their customers out of it ${cite("nominetReminder")})`,
            ],
            [
              `.uk, days ${ukPd[0]}-${ukPd[1]} after expiry`,
              `Nobody can renew it; a buyer can read its exact drop time on Nominet's drop list and register it from day ${ukDrop}`,
              `Nominet: pending delete runs from day ${ukPd[0]} to day ${ukPd[1]} ${cite("nominetExpiry")}, and the name drops at the UTC time on the public daily drop list ${cite("nominetDropLists")}`,
              "The name's `drop_time` on the drop list",
            ],
            [
              `.de deleted, days 1-${deRgp} of the redemption grace period`,
              "Ask your provider to re-register it for you as the last holder; another provider can do it with an AuthInfo code that DENIC mails to you",
              `DENIC: for ${deRgp} days after deletion only the last holder, or someone the holder names, can re-register it, and DENIC charges nothing for the period itself ${cite("denicRgp")}`,
              "DENIC's domain query shows the name is in a redemption grace period (RGP)",
            ],
            [
              `.eu reaching its expiry date (day 0)`,
              "If you want to keep it, make sure the registrar does not delete it before expiry; otherwise it renews",
              `EURid's terms renew a .eu tacitly for ${euYears} year unless EURid gets a deletion request through the registrar before the term ends ${cite("euridTerms")}`,
              "Your registrar's auto-renew or deletion setting for the name",
            ],
            [
              `.co, days 1-${coGrace} after expiry`,
              "Renew through your registrar before its own deadline; the registry's 45 days are the registrar's window, not yours",
              `The .CO Registry auto-renews an expired .co by default and gives the registrar ${coGrace} days to delete it for a refund; once deleted, ${coRgp} days of redemption follow, then ${coPd} of pending delete. A registrar account set to auto-delete sends the name to redemption at expiry ${cite("coRegistrarGuide")}`,
              "Your registrar's renewal deadline for the name",
            ],
            [
              `.co deleted by the registrar, days 1-${coRgp} of redemption`,
              `Restore it through that registrar; Dynadot charges ${usd(co.restore)} ${cite("dynadotTlds")}. After ${coRgp} days come ${coPd} days of pending delete, when nobody can restore it`,
              `The .CO Registry: a deleted .co can be restored for ${coRgp} days after the delete request, is deleted after ${coRgp + coPd} days, and a restore includes a renewal of at least one year ${cite("coRegistrarGuide")}`,
              "Your registrar account shows the name as deleted or in redemption, not yet pending delete",
            ],
            [
              `.ca, .io or .ai, from day 1 after expiry`,
              "Ask your registrar for the exact deadline and renew before it",
              `Your registrar account is the place to check: CIRA's pages returned HTTP 403 ${cite("ciraLifecycle")}, NIC.IO's renewal policy did not load ${cite("nicIoRenewal")}, and nic.ai's FAQ gives no day counts ${cite("nicAiFaq")}`,
              "The status and deadline shown in your registrar account",
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        { type: "p", text: "Four inputs set the deadline, whether you own the name or want to buy it." },
        {
          type: "list",
          items: [
            `**The extension.** ICANN's ERRP, with its ${rgp}-day redemption, is written for gTLDs such as .com, .net and .org ${cite("icannErrp")}. Country-code registries publish their own rules: Nominet for .uk, DENIC for .de, EURid for .eu, the .CO Registry for .co.`,
            `**Which clock applies.** The .uk days count from the expiry date. The gTLD and .de periods count from the day the name is deleted, and the registrar chooses that day: Cloudflare starts redemption on day ${cfRedFrom} after expiry ${cite("cloudflareFaq")}, Porkbun typically deletes on days ${range("porkbun.deleteDays")} ${cite("porkbunExpiry")}.`,
            "**The current status.** For .com, .net and .org, RDAP or ICANN Lookup shows `redemption period` or `pending delete`. For .uk, Nominet lists names from redemption onward on its public drop list. For .de, DENIC's domain query says when the name was deleted and that it is in the RGP.",
            `**Your registrar's own rules.** Porkbun says some ccTLDs, naming ${val("porkbun.ccTldNoGrace")}, may have no grace period and may enter redemption or deletion days before expiry ${cite("porkbunExpiry")}, so the registrar's date can come before the registry's.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from the expiry date to the day anyone can register it" },
        {
          type: "list",
          ordered: true,
          items: [
            "**Day 0, find the rulebook.** Note the extension. For .com, .net or .org the ICANN rules apply; for a country code, use the registry's rules in the table above, or ask the registrar if the row is blank.",
            `**Day 0, find the clock.** For .uk, count days from the expiry date. For .com, .net, .org and .de, find the deletion date: in RDAP or ICANN Lookup for gTLDs, in DENIC's domain query for .de. Until the name is deleted, the registrar's own renewal rules apply; the [guide to setting auto-renew](/blog/stop-domain-expiring-by-accident) covers preventing this before day 0.`,
            `**Day 1 onward, renew or restore.** A .uk renews at any point up to day ${ukRedemption[1]} ${cite("nominetExpiry")}. A deleted gTLD is restored through the deleting registrar within ${rgp} days ${cite("icannErrp")}. A deleted .co is restored through its registrar within ${coRgp} days ${cite("coRegistrarGuide")}. A deleted .de is re-registered for the last holder within ${deRgp} days, through the old provider or a new one using the AuthInfo DENIC mails ${cite("denicRgp")}.`,
            `**Last ${pd} days, nothing to restore.** A gTLD in its ${pd}-day pending delete ${cite("icannExpiryFaq")} and a .uk on days ${ukPd[0]}-${ukPd[1]} ${cite("nominetExpiry")} cannot be renewed by anyone.`,
            `**Release day, register or backorder.** A gTLD is released ${gtldDrop} days after deletion ${cite("icannErrp")} ${cite("icannExpiryFaq")}, a .uk at its listed drop time on day ${ukDrop} ${cite("nominetExpiry")} ${cite("nominetDropLists")}, and a .de once its ${deRgp}-day RGP ends. To compete for it, see the [backorder service comparison](/blog/which-backorder-service-to-use).`,
          ],
        },

        { type: "h2", id: "last-day-by-extension", text: "The last day to recover, and the first day anyone else can register, by extension" },
        { type: "p", text: `Each row is computed from that registry's published periods. Restore prices are Dynadot's regular prices from its public pricing page ${cite("dynadotTlds")}; other registrars charge differently.` },
        {
          type: "table",
          caption: "Recovery deadline, release day and recovery cost by extension, from registry pages checked December 3-4, 2026",
          columns: ["Extension", "Clock starts", "Last day the owner can renew or restore", "First day anyone else can register", "What recovering costs (sourced)"],
          rows: [
            [
              ".com, .net, .org",
              "Deletion, on a day the registrar sets",
              `Day ${rgp} after deletion`,
              `Day ${gtldDrop} after deletion ${cite("icannErrp")} ${cite("icannExpiryFaq")}; at Cloudflare that is after day ${cfPdTo} from expiry ${cite("cloudflareFaq")}`,
              `Restore at Dynadot: ${usd(com.restore)} for a .com, against a ${usd(com.renew)} renewal ${cite("dynadotTlds")}`,
            ],
            [
              ".co",
              "Expiry for the grace period; deletion for redemption",
              `Until the registrar deletes it (its choice, within the registry's ${coGrace}-day window); then ${coRgp} days to restore, so day ${coGrace + coRgp} after expiry at the latest`,
              `${coRgp + coPd} days after deletion: from day ${coRgp + coPd} after expiry if the registrar deletes at expiry, to day ${coMaxDrop} (${coGrace} + ${coRgp} + ${coPd}) if it deletes on day ${coGrace}`,
              `Restore at Dynadot: ${usd(co.restore)}, against a ${usd(co.renew)} renewal`,
            ],
            [
              ".uk",
              "Expiry",
              `Day ${ukRedemption[1]} after expiry, as a renewal`,
              `Day ${ukDrop} after expiry ${cite("nominetExpiry")}, at the time on Nominet's drop list ${cite("nominetDropLists")}`,
              `A renewal; Cloudflare charges no restore fee up to day ${val("cloudflare.ukRenewDays")}`,
            ],
            [
              ".de",
              "Deletion",
              `Day ${deRgp} after deletion, as a re-registration for the last holder`,
              `After the ${deRgp}-day RGP ends`,
              `DENIC charges nothing for the RGP ${cite("denicRgp")}`,
            ],
            [".eu", `None at expiry: renews for ${euYears} year unless deleted first`, "After deletion", NOT_VERIFIED, NOT_VERIFIED],
            [".io", NOT_VERIFIED, NOT_VERIFIED, NOT_VERIFIED, `Dynadot lists a ${usd(io.restore)} .io restore`],
            [".ca, .ai", NOT_VERIFIED, NOT_VERIFIED, NOT_VERIFIED, NOT_VERIFIED],
          ],
        },
        {
          type: "p",
          text: `Within the gTLD rules, each registrar sets its own renewal window and restore fee. 101domain ${cite("onezeroOneRedemption")} and Cloudflare ${cite("cloudflareFaq")} let an owner renew for ${val("onezeroone.graceDays")} days after expiry and Name.com for up to about ${val("namecom.graceDays")} days for .com ${cite("namecomDocs")}; the listed .com restore fee runs from ${usd(val("cloudflare.restoreCom"))} at Cloudflare ${cite("cloudflarePricing")} to ${usd(val("enom.restoreCom"))} plus a renewal at Enom ${cite("enomRedemption")}. All ${registrarCount} registrars are side by side, with the quote behind each cell, in ${timelineLink("the registrar expiry timeline table")}.`,
        },
        {
          type: "p",
          text: `The gap between .uk and the gTLDs is large. A .uk owner can still renew on day ${ukRedemption[1]} after expiry without a restore step ${cite("nominetExpiry")}, while a .com at Cloudflare enters redemption on day ${cfRedFrom} and is gone after day ${cfPdTo} ${cite("cloudflareFaq")}.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**A registrar auction before deletion.** Registrars can sell an expired gTLD before it is deleted, which ends the owner's options early; the [expired-domain walkthrough](/blog/domain-expired-what-to-do-today) lists each registrar's days. For .co, since ${val("co.expiredPolicyEffective")} the .CO Registry bars registrars from auctioning an expired .co without its written authorization ${cite("coExpiredPolicy")}.`,
            `**A .de with no provider.** If no provider administers a .de any more, DENIC moves it to its TRANSIT procedure instead of deleting it at once; the holder must pay, transfer or delete it within the period set in DENIC's letter ${cite("denicTransit")}.`,
            "**A waived or disputed .de.** The last holder can waive the RGP in writing to DENIC, which ends it early, and a .de with a DISPUTE entry skips the RGP and goes to the DISPUTE holder.",
            `**Renewing a .uk directly with Nominet.** Nominet lets registrants renew in its online account from day ${val("uk.suspensionWarningDay")} after expiry ${cite("nominetReminder")}, which helps if the registrar is unresponsive.`,
            "**A registry page we can read.** When a registry page we can read states the .ca, .io or .ai lifecycle, the blank rows here get day counts.",
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Is the redemption period 30 days for every extension?",
              answer: `No. ICANN requires ${rgp} days for gTLDs such as .com, .net and .org (sponsored gTLDs excepted). Nominet's .uk redemption runs from day ${ukRedemption[0]} to day ${ukRedemption[1]} after expiry, and DENIC's .de period is ${deRgp} days after deletion.`,
            },
            {
              question: "Is a .uk redemption period the same as a .com's?",
              answer: `No. A .com's ${rgp} days start at deletion and need a restore through the deleting registrar. A .uk's redemption starts on day ${ukRedemption[0]} after expiry, ends on day ${ukRedemption[1]}, and is an ordinary renewal; Cloudflare charges no restore fee for it. Both names stop resolving during redemption.`,
            },
            {
              question: "Is a .de redemption grace period the same as a .com's?",
              answer: `Both last ${rgp} days from deletion, but they work differently. A .de is re-registered for the last holder rather than restored, any provider can do it with an AuthInfo DENIC mails, and DENIC charges nothing for the period. The registry pages read for this guide state no .de pending-delete stage.`,
            },
            {
              question: "When can someone else register an expired .uk compared with an expired .com?",
              answer: `A .uk drops ${ukDrop} days after its expiry date ${cite("nominetExpiry", "Nominet")}, at a UTC time on Nominet's public drop list ${cite("nominetDropLists", "Nominet's drop lists")}. A .com is released ${gtldDrop} days after deletion, and the registrar picks the deletion day; at Cloudflare that puts the release after day ${cfPdTo} from expiry.`,
            },
            {
              question: "Which registrar charges the lowest fee to restore a .com from redemption?",
              answer: `Across the ${registrarCount} registrars in the timeline table, Cloudflare lists the lowest .com restore fee, ${usd(val("cloudflare.restoreCom"))} ${cite("cloudflarePricing", "Cloudflare's price list")}, and Enom the highest, ${usd(val("enom.restoreCom"))} ${cite("enomRedemption", "Enom's support article")}; both charge the renewal on top. Only the registrar that deleted the name can restore it, so another registrar's lower fee does not apply.`,
            },
          ],
        },
      ],
      sources: [
        "icannErrp",
        "icannExpiryFaq",
        "icannLookup",
        "nominetExpiry",
        "nominetReminder",
        "nominetDropLists",
        "denicRgp",
        "denicTransit",
        "euridTerms",
        "euridRegistrarAgreement",
        "euridQuarantineFaq",
        "coRegistrarGuide",
        "coExpiredPolicy",
        "ciraLifecycle",
        "nicIoTerms",
        "nicIoRenewal",
        "nicAiFaq",
        "cloudflareFaq",
        "cloudflarePricing",
        "onezeroOneRedemption",
        "namecomDocs",
        "enomRedemption",
        "dropcatchguideTimelines",
        "dynadotTlds",
        "porkbunExpiry",
        "nsqRedemptionFees",
        "nsqRenewVsRestore",
      ],
    };
  },
};
