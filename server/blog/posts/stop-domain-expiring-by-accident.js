// Decision post: the settings that keep a domain from lapsing. Registrar
// behaviour comes from each registrar's own help pages via the store.
const { val, usd, range, dynadotPrice, restorePremium, cite } = require("../store");

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: "stop-domain-expiring-by-accident",
  title: "Stop a domain from expiring by accident: the 6 settings to check",
  description:
    "Auto-renew, the payment source, the balance behind it, the notice email, yearly registration data and the first renewal attempt date: what Cloudflare, Dynadot, Namecheap, NameSilo and Porkbun publish about each.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-03",
  status: "approved",
  critic: { date: "2026-12-03", passes: 5, result: "CLEAN (skeptical HN critic, 6 categories; clean on pass 5)" },
  approval: { by: "site owner (in chat: \"publish all of them now\")", date: "2026-12-03" },
  evidence: {
    trigger:
      "Owners who want to avoid an accidental lapse need to know what each registrar does before expiry: auto-renew defaults, attempt dates, payment order and retries. No page on the site lists them; the existing guides start at the expiry date.",
    numbers: [
      { label: "Settings in the checklist (the walkthrough's numbered steps; tests/blog.test.js counts them)", value: "6", source: "server/blog/posts/stop-domain-expiring-by-accident.js walkthrough", date: "2026-12-03" },
      { label: "Dynadot first auto-renew attempt", value: "15 days before expiry", source: "https://www.dynadot.com/help/question/set-auto-renew", date: "2026-12-03" },
      { label: "Cloudflare first auto-renew attempt", value: "about 30 days before expiry", source: "https://developers.cloudflare.com/registrar/account-options/renew-domains/", date: "2026-12-03" },
      { label: "ICANN renewal notices", value: "26-35 and 4-10 days before expiry", source: "https://www.icann.org/en/resources/registrars/consensus-policies/errp", date: "2026-11-12" },
    ],
    rejectedAlternatives: [
      { option: "Recommend one registrar's renewal setup", why: "The post compares published behaviour; it does not rank registrars." },
      { option: "Describe NameSilo's monthly renewal run from search snippets", why: "Not official pages; the post uses NameSilo's own automatic renewals page (saved browser capture, 2026-12-11) instead." },
      { option: "Describe Porkbun's card requirement for auto-renew", why: "The Porkbun page we read states only the default; the payment rules on other pages were not read directly." },
    ],
    artifacts: ["data/blog/facts.json", "https://developers.cloudflare.com/registrar/account-options/renew-domains/", "https://www.dynadot.com/help/question/set-auto-renew"],
  },
  build() {
    const com = dynadotPrice("com");
    const io = dynadotPrice("io");
    const co = dynadotPrice("co");
    const net = dynadotPrice("net");
    const org = dynadotPrice("org");
    const cfFirst = val("cloudflare.firstAutoRenewDays");
    const dyFirst = val("dynadot.autoRenewDaysBefore");
    const premiumRow = (tld, price) => [`.${tld}`, usd(price.renew), usd(price.restore), usd(restorePremium(tld))];

    return {
      lead: [
        `Check six settings on any domain you cannot lose: auto-renew, the payment source, the balance or card behind it, the email that receives renewal notices, the registration data you confirm each year, and the day your registrar first tries to renew. ICANN requires gTLD registrars to send notices ${range("icann.noticeMonthBefore")} and ${range("icann.noticeWeekBefore")} days before expiry, but Cloudflare's first auto-renew attempt comes about ${cfFirst} days before and Dynadot's ${dyFirst} days before, so fix a failing card before those dates, not when the week-before notice arrives.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: "What to check before a .com or other extension expires, by registrar and days to expiry",
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com at Cloudflare, more than ${cfFirst} days before expiry`,
              "Confirm auto-renew is on and the primary payment method works",
              `Cloudflare enrolls domains in auto-renew by default, first tries about ${cfFirst} days before expiry, last tries the day before, and makes ${val("cloudflare.autoRenewRetries")} more attempts after a failed charge ${cite("cloudflareRenew")}`,
              "The primary payment method's expiry date",
            ],
            [
              `.com at Dynadot, more than ${dyFirst} days before expiry`,
              `Keep account credit covering the combined renewal price of every domain due in the next ${dyFirst} days (${usd(com.renew)} per .com) or set a card or PayPal`,
              `Dynadot tries auto-renewal ${dyFirst} days before expiry; account credit is the default of its ${val("dynadot.autoRenewPaymentTypes")} payment types; after a failure it emails and retries every day ${cite("dynadotSetAutoRenew")} ${cite("dynadotAutoRenewPayment")}`,
              "The account credit balance",
            ],
            [
              ".com at NameSilo, before day 0 (the expiry date)",
              "Turn auto-renew on for the domain and fund Account Funds",
              `NameSilo draws Account Funds before any card; a domain without auto-renewal does not renew automatically, whatever the balance ${cite("namesiloAccountFunds")}`,
              "The auto-renew setting on each domain",
            ],
            [
              ".com at Porkbun, before day 0 (the expiry date)",
              "Confirm auto-renew is still on for the domain",
              `Porkbun enables auto-renew by default when you register a domain; it can be turned off per domain ${cite("porkbunAutoRenew")}`,
              "The auto-renew toggle in Domain Management",
            ],
            [
              `.com or other gTLD at Namecheap, more than ${val("namecheap.reminderDays")[0]} days before expiry`,
              "Make sure the reminder emails reach an inbox you read",
              `Namecheap sends reminders ${val("namecheap.reminderDays").slice(0, 4).join(", ")} days before expiry and on the expiry date ${cite("namecheapAfterExpiry")}`,
              "The account email address",
            ],
            [
              `.uk at Cloudflare, days 1-${val("cloudflare.ukRenewDays")} after expiry`,
              "Renew it; the standard redemption process does not apply",
              `Cloudflare renews .uk names with no restore fee up to ${val("cloudflare.ukRenewDays")} days after expiry ${cite("cloudflareFaq")}`,
              "The expiry date in the Cloudflare dashboard",
            ],
            [
              ".de, .cx or .am at Porkbun, before day 0 (the expiry date)",
              "Renew before the expiry date",
              `Porkbun says some ccTLDs, such as .de, .cx and .am, may have no grace period and may enter redemption or deletion before expiry ${cite("porkbunExpiry")}`,
              "The registrar's rules for that extension",
            ],
          ],
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            "**Which registrar holds each domain.** The settings, attempt dates and retry rules below differ by registrar.",
            "**Each domain's expiry date.** Every deadline in the walkthrough counts back from it.",
            "**Which payment source pays.** Account credit, a card or PayPal, and when that card expires.",
            "**Which email gets the notices.** Both the account email and the registrant email in the registration data.",
            `**How many years to renew ahead.** Cloudflare's renewal form allows up to ${val("cloudflare.maxRenewYears")} years ${cite("cloudflareRenew")}. A longer term pushes every deadline further out.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: the 6 settings, with deadlines" },
        {
          type: "list",
          ordered: true,
          items: [
            `**Auto-renew, any day.** Turn it on for every domain you want to keep. Cloudflare and Porkbun turn it on by default ${cite("cloudflareRenew")} ${cite("porkbunAutoRenew")}; at NameSilo, a domain without auto-renewal does not renew from Account Funds ${cite("namesiloAccountFunds")}.`,
            `**Payment source, any day.** Dynadot accepts account credit (its default), a card or PayPal ${cite("dynadotAutoRenewPayment")}; Cloudflare charges the primary payment method; NameSilo draws Account Funds before a card ${cite("namesiloAccountFunds")}, and its auto-renewals can be paid from Account Funds, a stored credit card or a PayPal account ${cite("namesiloAutoRenew")}.`,
            `**Balance or card, before the first attempt day in step 6.** Keep credit for the combined one-year renewal of every domain due in that window: at Dynadot ${usd(com.renew)} per .com, ${usd(co.renew)} per .co and ${usd(io.renew)} per .io ${cite("dynadotTlds")}.`,
            `**Notice email, before day -${val("icann.noticeMonthBefore")[1]}.** ICANN's first required notice goes out ${range("icann.noticeMonthBefore")} days before expiry for gTLDs, the second ${range("icann.noticeWeekBefore")} days before, and one more within ${val("icann.noticeAfterExpiry")} days after ${cite("icannErrp")}. NameSilo's question page on renewals before the expiration date summarizes the same two pre-expiry notices ${cite("nsqRenewBeforeExpiry")}.`,
            `**Registration data, the day the annual reminder arrives.** Confirm or correct the registrant name and email it shows; registrars must present it at least annually ${cite("icannWdrp")}.`,
            `**First renewal attempt day.** Cloudflare first tries about ${cfFirst} days before expiry (day -${cfFirst}) ${cite("cloudflareRenew")} and Dynadot ${dyFirst} days before (day -${dyFirst}) ${cite("dynadotSetAutoRenew")}; NameSilo tries at the beginning of the calendar month the domain expires in ${cite("namesiloAutoRenew")}; at any registrar, fund the account before ICANN's ${range("icann.noticeMonthBefore")}-day notice.`,
          ],
        },

        { type: "h2", id: "cost-by-day", text: "What a missed renewal costs, by day" },
        {
          type: "p",
          text: `Before expiry and through Dynadot's grace period of typically ${val("dynadot.graceDays")} days, a renewal costs the regular price ${cite("dynadotRestore")}. After deletion, the same year of the name costs the restore price, which includes the renewal. The table uses Dynadot's regular prices because Dynadot lists restore prices per extension on a page we could read.`,
        },
        {
          type: "table",
          caption: `Dynadot regular prices, renewing on time vs restoring after deletion ${cite("dynadotTlds")}`,
          columns: ["Extension", "Before expiry and through grace (typically 30 days at Dynadot), renew", "Redemption, restore", "Extra cost of missing the grace period"],
          rows: [premiumRow("com", com), premiumRow("net", net), premiumRow("org", org), premiumRow("io", io), premiumRow("co", co)],
        },
        {
          type: "p",
          text: `After the ${val("icann.pendingDeleteDays")}-day pending delete, no price applies ${cite("icannExpiryFaq")}: the name is gone unless you catch it at the drop like any other buyer. If your domain has already expired, the [expired-domain walkthrough](/blog/domain-expired-what-to-do-today) covers what to do by day.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**A ccTLD.** ICANN's notice rules are written for gTLDs ${cite("icannErrp")}; for .co, .io and .ai, notices and grace periods come from the registry and the registrar.`,
            `**A .co name's DNS.** Porkbun says that for some TLDs, such as .co, the registry may assign its own name servers right after expiry, so the site can stop working on day 0 ${cite("porkbunExpiry")}.`,
            `**An expired-domain auction.** At Porkbun a lapsed name may be listed at auction on days ${range("porkbun.auctionListDays")} and is renewable only until it gets a bid ${cite("porkbunExpiry")}; at NameSilo expired-domain auctions run from day ${val("namesilo.auctionDays")[0]} to day ${val("namesilo.auctionDays")[1]} and for most domains renewal is possible only before day ${val("namesilo.renewBeforeDay")} ${cite("namesiloFaq")}. Renew before expiry rather than counting on the grace period.`,
            `**A failed charge.** Cloudflare stops after the extra attempts and you must renew by hand ${cite("cloudflareRenew")}; Dynadot keeps retrying daily until the domain leaves the account ${cite("dynadotSetAutoRenew")}.`,
            "**A registrar's own defaults.** Check each domain's auto-renew setting in the account rather than assuming a default.",
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Is auto-renew on by default at every registrar?",
              answer: `No single rule applies. Cloudflare enrolls domains in auto-renew by default and Porkbun enables it when you register a domain. NameSilo makes it optional per domain and attempts the renewal at the beginning of the calendar month the domain expires in ${cite("namesiloAutoRenew")}. Check the setting on each domain.`,
            },
            {
              question: "What happens if the auto-renew charge fails?",
              answer: `At Cloudflare you get an email and ${val("cloudflare.autoRenewRetries")} more attempts, then you must renew by hand ${cite("cloudflareRenew")}. Dynadot emails you and retries every day until the domain leaves your account. Fixing the card or adding credit lets the next attempt succeed.`,
            },
            {
              question: "Does account credit renew a domain that has auto-renew turned off?",
              answer: "At NameSilo, no: its blog says a domain without auto-renewal will not renew automatically regardless of your balance. At any registrar, turn auto-renew on for the domain first, then fund the account.",
            },
            {
              question: "Do ICANN's renewal reminders apply to .io and .co names?",
              answer: `ICANN's Expired Registration Recovery Policy is written for gTLDs such as .com, where notices go out ${range("icann.noticeMonthBefore")} and ${range("icann.noticeWeekBefore")} days before expiry. For .io and .co, ICANN's schedule does not apply and no registry notice schedule is verified, so check your registrar's notice settings and set auto-renew rather than waiting for an email.`,
            },
          ],
        },
      ],
      sources: [
        "icannErrp",
        "icannWdrp",
        "icannExpiryFaq",
        "cloudflareRenew",
        "cloudflareFaq",
        "dynadotSetAutoRenew",
        "dynadotAutoRenewPayment",
        "dynadotRestore",
        "dynadotTlds",
        "namecheapAfterExpiry",
        "namecheapGrace",
        "namesiloAccountFunds",
        "namesiloAutoRenew",
        "namesiloFaq",
        "nsqRenewBeforeExpiry",
        "porkbunAutoRenew",
        "porkbunExpiry",
      ],
    };
  },
};
