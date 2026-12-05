// Decision post: will someone else catch this dropping .com, and so should you backorder it,
// where, or wait and register it by hand? Every rate is read from
// data/blog/dropping-domain-catch-rates.json (this site's RDAP measurements, aggregates only),
// which is also served at /blog/data/dropping-domain-catch-rates.json and .csv.
const { val, usd, range, dynadotPrice, catchRates, cite, NOT_VERIFIED } = require("../store");

const SLUG = "dropping-domain-catch-rates";
const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const longDate = (iso) => LONG_DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** "December 5-6, 2026" (or one date) for the drop dates measured. */
function dateSpan(dates) {
  const sorted = [...dates].sort();
  if (sorted.length === 1) return longDate(sorted[0]);
  const [month, day] = longDate(sorted[0]).replace(",", "").split(" ");
  return `${month} ${day}-${Number(sorted.at(-1).slice(8, 10))}, ${sorted[0].slice(0, 4)}`;
}
const n = (value) => Number(value).toLocaleString("en-US");
const pct = (value) => `${value}%`;
/** "12 of 200 (6%)" */
const share = (row) => `${row.caught_at_drop} of ${row.n} (${pct(row.caught_pct)})`;

const TYPE = {
  words: "letters only, split into words by SnapNames",
  letters: "letters only, no word split",
  digits: "contains a digit, no hyphen",
  hyphen: "contains a hyphen",
};
const TYPE_SHORT = {
  [TYPE.words]: "Letters split into words by SnapNames",
  [TYPE.letters]: "Other letters-only",
  [TYPE.digits]: "With a digit",
  [TYPE.hyphen]: "With a hyphen",
};
const LENGTHS = ["4-5", "6-7", "8-10", "11-14", "15+"];
/** Illustrative catch charge for the break-even (a reader input, not a quoted price). */
const ILLUSTRATIVE_CHARGE = 100;
/** "$1,385.00" */
/** "$3,900": whole dollars for rounded estimates. */
const usd0 = (amount) => `$${Number(amount).toLocaleString("en-US")}`;
/** Two significant figures: 479 -> 480, 3854 -> 3900. */
const roundSig = (value) => { const m = 10 ** (Math.floor(Math.log10(value)) - 1); return Math.round(value / m) * m; };
const usdc = (amount) => `$${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** @type {import("../types").BlogPost} */
module.exports = {
  slug: SLUG,
  title: "Will someone else catch this dropping .com? Measured catch rates by name type from one day's deletions",
  description:
    "Of 954 sampled .com names deleted on December 5, 2026, 11% were re-registered within the hour. Catch rate by length and character type from Verisign RDAP checks before and after the drop, which registrar groups caught them, and when a backorder beats registering by hand.",
  archetype: "explainer_guide",
  primaryChannel: "seo_aeo",
  datePublished: "2026-12-05",
  status: "approved",
  // Default. With this post approved and unlinked, the approved owner-link share is 2 of 7 (28.6%), inside 25-35%.
  linkOwner: false,
  critic: { date: "2026-12-05", passes: 21, result: "CLEAN on pass 21, factual scope only (skeptical HN critic, categories 5-6: facts and caveats). Passes 1-12 were full 6-category passes and none returned CLEAN; scope narrowed after pass 12; passes 13-17 each found 1-2 factual or caveat issues, all fixed; CLEAN on pass 18; lead then shortened to about 70 words and re-checked: pass 19 found 2 caveat issues and pass 20 found 1, all fixed" },
  approval: { by: "site owner (in chat: \"approve everything\")", date: "2026-12-05" },
  dataset: (() => {
    const r = catchRates();
    const drops = r.cohortsMeasured.map((item) => item.dropDate).sort();
    return {
      name: r.title,
      description: `${r.description} ${r.method}`,
      license: "https://creativecommons.org/licenses/by/4.0/",
      dateModified: r.dateModified,
      temporalCoverage: drops.length === 1 ? drops[0] : `${drops[0]}/${drops.at(-1)}`,
      measurementTechnique: "RDAP queries to Verisign's .com server before and after each name's deletion; stratified random sample from the SnapNames deleting list",
      variableMeasured: [
        "Share of names re-registered within 60 minutes of the first new registration among the sampled names (caught at the drop)",
        "Share registered after that window, before the recheck",
        "Share still unregistered at the recheck",
        "Registrar group of the new registration (by IANA RDAP base URL)",
      ],
      isBasedOn: r.sources.map((source) => source.url),
      files: [
        { path: `/blog/data/${SLUG}.json`, format: "application/json" },
        { path: `/blog/data/${SLUG}.csv`, format: "text/csv" },
      ],
    };
  })(),
  evidence: {
    trigger:
      "Searchers about to backorder a specific dropping .com ask whether anyone else will catch it. The answers they find say good names get caught, without a number; no page states what share of one day's deleted .com names were re-registered at the drop, by name type, or which registrar groups took them.",
    numbers: [
      { label: "Sampling and request rate: about 50 names per stratum cell; at most about 2 RDAP requests per second", value: "50 / 2", source: "Method of this post (data/blog/dropping-domain-catch-rates.json)", date: "2026-12-05" },
      { label: "HTTP status codes: RDAP for a name not registered; the SnapNames terms page", value: "404 / 403", source: "Verisign .com RDAP responses in this dataset; https://www.snapnames.com/terms on 2026-12-05", date: "2026-12-05" },
      { label: "Confidence level of the Wilson intervals", value: "95", source: "Method of this post", date: "2026-12-05" },
      { label: "Illustrative catch charge for the break-even (reader input, not a quoted price); formula constant 100 - rate", value: "$100.00 / 100", source: "Worked example chosen for this post", date: "2026-12-05" },
      { label: "Computed break-even values at a hypothetical $100 charge and $11.62 by hand (two significant figures), at the weighted caught-within-the-hour rate and at its 95% range ends: word names, 4-7 non-word, 8+ non-word, hyphenated", value: "$480 ($360-$660) / $540 ($390-$780) / $1300 ($780-$2200) / $3900 ($1500-$11000)", source: "(100 - (1 - p) x 11.62) / p, p from data/blog/dropping-domain-catch-rates.json", date: "2026-12-05" },
      { label: "Minutes after the first catch: median, 90th percentile, last (from speedSecondsAfterFirstCatch 1238 / 2216 / 3082 seconds)", value: "21 / 37 / 51", source: "data/blog/dropping-domain-catch-rates.json", date: "2026-12-05" },
      { label: "Minutes from 13:00 UTC to the first later registration (13:17 UTC)", value: "17", source: "data/blog/dropping-domain-catch-rates.json laterWindowUtc", date: "2026-12-05" },
      { label: "Hours from the first new registration (12:01 UTC) to the recheck (16:31-16:41 UTC)", value: "4.5", source: "data/blog/dropping-domain-catch-rates.json", date: "2026-12-05" },
      { label: "Join-by date of a cohort in the list not yet measured", value: "1", source: "SnapNames deleting list join-by dates", date: "2026-12-06" },
      { label: "Join-by date of a cohort in the list not yet measured", value: "1", source: "SnapNames deleting list join-by dates", date: "2026-12-08" },
      { label: "Cohorts in the list (join-by dates December 5-8) and cohorts measured", value: "4 / 1", source: "SnapNames deleting list; data/blog/dropping-domain-catch-rates.json", date: "2026-12-05" },
    ],
    rejectedAlternatives: [
      { option: "Publish the sampled names or the deleting list", why: "The SnapNames terms page returned HTTP 403, so the list's terms are unverified; it is used only as a sample frame and the post publishes aggregates." },
      { option: "Rank backorder services by catch rate", why: "A registrar group's share of catches shows who registered the names, not the odds a given customer's order wins; services that catch through other platforms do not say which ones." },
      { option: "Use bidder counts from the list as a predictor", why: "The Bidders column was empty for every .com row in the downloaded list, so it carries no signal for .com." },
      { option: "Report seconds from deletion to catch", why: "RDAP shows when a name was registered again but not the second it was deleted, and the day's deletions ran over about 50 minutes, so per-name catch speed cannot be measured this way." },
    ],
    artifacts: [`data/blog/${SLUG}.json`, `data/blog/${SLUG}.csv`, "https://www.snapnames.com/file_dl.sn?file=deletinglist.zip", "https://www.iana.org/assignments/registrar-ids"],
  },
  build() {
    const r = catchRates();
    const all = r.row("overall", "all measured names");
    const len = Object.fromEntries(LENGTHS.map((group) => [group, r.row("length", group)]));
    const type = Object.fromEntries(Object.entries(TYPE).map(([key, group]) => [key, r.row("character type", group)]));
    const cell = (l, t) => r.row("length x character type", `${l} / ${TYPE[t]}`);
    const grp = (g) => r.row("decision group", g);
    const G = {
      words: grp("letters only, split into words by SnapNames, any length"),
      short: grp("letters only without a word split, or containing a digit; 4-7 characters"),
      long: grp("letters only without a word split, or containing a digit; 8+ characters"),
      hyphen: grp("contains a hyphen, any length"),
    };
    const drops = r.cohortsMeasured.map((item) => item.dropDate);
    const span = dateSpan(drops);
    const wave = r.cohortsMeasured[0];
    const hm = (iso) => iso.slice(11, 16);
    const firstCatch = hm(r.catchWindowUtc.first);
    const lastCatch = hm(r.catchWindowUtc.last);
    const recheckFrom = hm(wave.recheckedFrom);
    const recheckTo = hm(wave.recheckedTo);
    const beforeLast = hm(r.beforeLastCheckPerJoinByDate["12/05/2026"]);
    const pd = val("icann.pendingDeleteDays");
    const register = dynadotPrice("com").register;
    const comRegister = usd(register);
    const cc = val("catchclub.commission");
    const nets = r.networks.filter((item) => item.caught_at_drop > 0);
    const caughtTotal = all.caught_at_drop;
    const netShare = (item) => Math.round((100 * item.caught_at_drop) / caughtTotal);
    const named = nets.filter((item) => item.network !== "Other registrars").sort((a, b) => b.caught_at_drop - a.caught_at_drop || a.network.localeCompare(b.network));
    const other = nets.find((item) => item.network === "Other registrars");
    const dc = r.network("DropCatch / NameBright");
    const gname = r.network("Gname");
    const gmo = r.network("GMO Internet (Onamae.com)");
    const drop = cite("catchRatesData");
    const later = all.registered_later;
    const weighted = r.populationWeighted;
    const download = `Download this table: [JSON](/blog/data/${SLUG}.json) · [CSV](/blog/data/${SLUG}.csv)`;
    const short = len["4-5"];
    const long = len["15+"];
    const words = type.words;
    const hyphen = type.hyphen;
    // Break-even: backordering (value V minus charge C, assuming your order wins) beats waiting
    // ((1 - p) x (V - registration)) only when V > (C - (1 - p) x registration) / p, with p the list-weighted rate.
    // p = share gone by the recheck (caught or registered later), the risk for a reader who registers after the run.
    const beAt = (pctValue) => {
      const p = pctValue / 100;
      return roundSig((ILLUSTRATIVE_CHARGE - (1 - p) * register) / p);
    };
    // p = weighted share caught within the first hour: the risk for a reader who registers about an hour after the first new registrations.
    const breakEven = (row) => beAt(row.weighted_caught_pct);
    const be = (row) => usd0(breakEven(row));
    const verdict = (row) => `Backorder if the name is worth more than about ${be(row)} to you (point estimate at a hypothetical ${usd(ILLUSTRATIVE_CHARGE)} catch charge; see the range in the break-even table); otherwise poll RDAP from about 13:00 UTC on deletion day and register on the first 404 (based on one day; the run's start on other days is unknown)`;
    const rates = (row) => `Caught within the first hour: ${pct(row.weighted_caught_pct)} weighted to the list's mix (95% range ${row.weighted_ci95_low}-${row.weighted_ci95_high}%); in the sample ${row.caught_at_drop} of ${row.n}`;
    const big3 = `${dc.network} ${dc.caught_at_drop}, ${gname.network} ${gname.caught_at_drop} and ${gmo.network} ${gmo.caught_at_drop}`;
    const groupsNamed = named.length;
    const placement = `catch.club, DropCatch and Dynadot are the three .com services whose terms this site could read. catch.club charges only on a catch but asks you to prefund the fee and registration (amount ${NOT_VERIFIED}) ${cite("catchclubResolved")}; placing a DropCatch backorder is free ${cite("dropcatchBackorders")}; Dynadot needs a ${usd(val("dynadot.backorderEligibility"))} balance or a ${usd(val("dynadot.backorderEligibility"))}+ order in the last ${val("dynadot.eligibilityDays")} days and bills only on a catch ${cite("dynadotPlaceBackorder")}`;

    return {
      lead: [
        `Of the .com names on the SnapNames deleting list deleted on ${span}, ${pct(weighted.caught_pct)} (weighted; ${pct(all.caught_pct)} of ${n(all.n)} sampled) were registered again within an hour of the first new registration, and ${pct(weighted.unregistered_pct)} were still unregistered about 4.5 hours later. SnapNames word-split names had the highest weighted rate (${pct(G.words.weighted_caught_pct)}) and hyphenated names the lowest (${pct(G.hyphen.weighted_caught_pct)}). Back-order only a name worth more to you than its break-even in the table below; otherwise register it by hand.`,
      ],
      blocks: [
        { type: "h2", id: "answer-by-situation", text: "Answer by situation" },
        {
          type: "table",
          caption: `Backorder or wait: dropping .com names by type (deletions of ${span}) ${drop}`,
          columns: ["Your situation", "What to do", "Why (sourced)", "Check first"],
          rows: [
            [
              `.com of letters only that SnapNames splits into words (any length), in its ${pd}-day pending delete`,
              verdict(G.words),
              `${rates(G.words)}; caught within the hour ${LENGTHS.slice(1).map((l) => cell(l, "words").caught_at_drop).join(", ")} of 50 from 6-7 to 15+ characters (only ${cell("4-5", "words").n} such names at 4-5), with overlapping ranges`,
              "Trademark and brand searches on the words, and the name's past site in the Wayback Machine",
            ],
            [
              `.com of 4-7 characters, no hyphen: letters with no word split, or any name with a digit, in its ${pd}-day pending delete`,
              verdict(G.short),
              rates(G.short),
              "Whether it reads as an acronym or brand, which this sample does not measure",
            ],
            [
              `.com of 8 or more characters, no hyphen: letters with no word split, or any name with a digit, in its ${pd}-day pending delete`,
              verdict(G.long),
              rates(G.long),
              "Past site or links, which can make any name contested",
            ],
            [
              `.com with a hyphen (any length), in its ${pd}-day pending delete`,
              verdict(G.hyphen),
              `${rates(G.hyphen)}; the weighted rate is low because ${cell("11-14", "hyphen").caught_at_drop} of 50 was caught at 11-14 characters and ${cell("15+", "hyphen").caught_at_drop} of 50 at 15+, the two bands that hold most hyphenated names on the list, so it is the least certain row`,
              "Trademark searches and the name's past use, which can make a hyphenated name contested",
            ],
            [
              `.com deleted and still not found in RDAP at 13:00 UTC or later on its deletion day`,
              `Register it by hand at any registrar; Dynadot's regular .com price is ${comRegister} ${cite("dynadotTlds")}`,
              `${later} of ${n(all.n)} names were registered after the first hour and before the recheck, about 4.5 hours after the first new registration`,
              "That RDAP at Verisign returns 404 for the name",
            ],
            [
              `.com you must have, any type, in pending delete (deleted within ${pd} days)`,
              "Backorder at one or more .com services whose catch charge you would accept; extra services can only help if they catch through different systems",
              `${placement}. catch.club is run by NameSilo and catches through platforms it does not name ${cite("catchclubHowItWorks")}; whether a catch.club order and a direct order elsewhere can compete with each other is not known`,
              `All three services' .com catch charges are ${NOT_VERIFIED} (catch.club: ${cc}% of an unstated base plus registration), and SnapNames' pages returned HTTP 403 ${cite("snapnamesFaq")}`,
            ],
          ],
        },

        {
          type: "p",
          text: `The first four rows split names by type and do not overlap (a name with a hyphen or a digit is counted by that character even if SnapNames splits it into words); the last two are situations that override them. The break-evens use the share caught within the first hour, weighted to the list's mix, because the walkthrough has you register from about 13:00 UTC, a time chosen because on ${span} the 60-minute window ran from ${firstCatch} UTC and its last catch came at ${lastCatch}; other days were not measured ${drop}. The word split is SnapNames' own (its Words column; this post did not find SnapNames' rule): only ${n(r.frame.wordSplitComByJoinByDate["12/05/2026"])} of the ${n(r.frame.comByJoinByDate["12/05/2026"])} .com names due that day were letters-only names with one, so names that look like words but have no split are counted in the other rows.`,
        },

        { type: "h2", id: "what-you-need-to-decide", text: "What you need to decide" },
        {
          type: "list",
          items: [
            `**Whether the name will be deleted.** Drop catching tries to register a name only once it is deleted and available ${cite("nsqDropCatching")}. All ${n(all.n)} sampled names in \`pending delete\` due on ${span} were deleted that day, and none kept its old registration ${drop}; the other three cohorts are not yet rechecked. [How to read the status](/blog/should-you-backorder-check-rdap-status).`,
            `**Its type.** In the sample (unweighted), letters-only names SnapNames splits into words were caught within the hour ${pct(G.words.caught_pct)} of the time and hyphenated names ${pct(G.hyphen.caught_pct)}, a gap well outside sampling error ${drop}. Among the other names without a hyphen (letters with no word split, or any with a digit), shorter names were caught more often (unweighted ${pct(G.short.caught_pct)} at 4-7 characters against ${pct(G.long.caught_pct)} at 8 or more; ${pct(G.short.weighted_caught_pct)} and ${pct(G.long.weighted_caught_pct)} weighted).`,
            `**What the name is worth to you, and the catch charge.** If nobody else wanted it, a backorder means paying the catch charge instead of ${comRegister} by hand ${cite("dynadotTlds")}; if someone did, waiting means losing it. The break-even section below turns that into a number.`,
            `**Which services.** NameSilo's catch.club post says the first registration request at the drop wins ${cite("catchclubResolved")}. The ${caughtTotal} catches went to ${groupsNamed} named registrar groups plus ${other ? other.caught_at_drop : 0} names at other registrars, led by ${big3} ${drop}; [which backorder service to use](/blog/which-backorder-service-to-use) compares the services' terms.`,
          ],
        },

        { type: "h2", id: "walkthrough", text: "Walkthrough: from pending delete to registered" },
        {
          type: "list",
          ordered: true,
          items: [
            `**Day 1 of pending delete: confirm the status.** Look the name up at Verisign's .com RDAP server ${cite("verisignRdap")}. \`pending delete\` lasts ${pd} days, after which the registry deletes the name ${cite("icannExpiryFaq")}.`,
            `**Same day: find its row.** Check whether the SnapNames deleting list shows a word split for it (its Words column; only ${n(r.frame.wordSplitComByJoinByDate["12/05/2026"])} of the ${n(r.frame.comByJoinByDate["12/05/2026"])} .com names due on ${span} were letters-only names with one; a hyphen or digit overrides the split), whether it has a hyphen or a digit, and its length before .com; then read its row in the situation table above ${drop}.`,
            `**Before deletion day: compare the name's worth with the break-even.** If it is worth more, or you must have it, place backorders at the services whose catch charge you accept, after reading their charging and failed-attempt terms ${cite("nsqBackorder")}; a status alone does not guarantee an order gets the name ${cite("nsqPendingDeletePrepare")}. The last time to place, change or cancel a DropCatch .com backorder is ${val("dropcatch.cutoffUtc")} on drop day; after that, orders are binding ${cite("dropcatchBackorders")}.`,
            `**Deletion day: if you placed no backorder, let the registry's deletion run pass.** On ${span} new registrations inside the first hour were seen from ${firstCatch} to ${lastCatch} UTC ${drop}. NameSilo's blog says drop-catch systems send requests within milliseconds ${cite("nsDropcatchSpeed")} and the drop time varies ${cite("nsDropTimes")}, so a hand attempt cannot be timed to a name's deletion, which RDAP does not show in advance (it shows a deletion only afterwards, as a 404); this sample also cannot tell hand registrations from automated ones.`,
            `**Deletion day, from about 13:00 UTC: poll RDAP and register on the first 404.** That time comes from one day: on ${span} the first new registrations appeared at ${firstCatch} UTC, but the end of the run was not observed, so a name deleted late may still be caught after 13:00. In this sample none of the ${later} names registered after the first hour went to DropCatch / NameBright, Gname, GMO Internet, SnapNames / Web.com or Domain Science, the groups with the most first-hour catches, but a name that is free when you first look may not stay free. Waiting longer costs names: ${later} of ${n(all.n)} sampled names (${G.words.registered_later} of ${G.words.n} word names) were registered between the first hour and the recheck about 4.5 hours later. A new record means someone registered it, at the drop or by hand later; its registrar field shows where it went.`,
            `**If it was caught: find out whether it is in an auction.** At catch.club only its own backorder holders bid, typically for ${range("catchclub.auctionDays")} days ${cite("catchclubResolved")}; DropCatch's auctions are public and run ${range("dropcatch.auctionDays")} days ${cite("dropcatchAuctions")}; Dynadot's are public and run ${range("dynadot.backorderAuctionDays")} days ${cite("dynadotBackorderAuction")}.`,
          ],
        },

        { type: "h2", id: "catch-rate-by-name-type", text: "Catch rate by name type, the break-even, and what each path costs" },
        {
          type: "table",
          caption: `.com names registered again within ${r.dropWindowMinutes} minutes of the first new registration among the sampled names, by character type; deleted ${span}, rechecked ${recheckFrom}-${recheckTo} UTC the same day; unweighted ${drop}`,
          columns: ["Character type", "Sampled", "Caught at the drop", "95% range", "Registered later", "Still unregistered"],
          rows: Object.values(TYPE).map((group) => {
            const row = r.row("character type", group);
            return [TYPE_SHORT[group], String(row.n), pct(row.caught_pct), `${row.ci95_low}-${row.ci95_high}%`, String(row.registered_later), String(row.unregistered)];
          }),
        },
        {
          type: "table",
          caption: `The same names by length (characters before .com) ${drop}`,
          columns: ["Length", "Sampled", "Caught at the drop", "95% range", "Registered later", "Still unregistered"],
          rows: LENGTHS.map((group) => {
            const row = len[group];
            return [`${group} characters`, String(row.n), pct(row.caught_pct), `${row.ci95_low}-${row.ci95_high}%`, String(row.registered_later), String(row.unregistered)];
          }),
        },
        { type: "p", text: download },
        {
          type: "p",
          text: `Read the length table with the type mix in mind: only ${cell("4-5", "words").n} word names of 4-5 characters were on the list that day, and all ${cell("4-5", "words").n} were sampled, against 50 sampled in every other band, each drawn from a larger number on the list ${drop}. The clearest length effect within one type is in digit names: ${cell("4-5", "digits").caught_at_drop} of 50 caught at 4-5 characters and ${cell("15+", "digits").caught_at_drop} of 50 at 15+. Hyphenated names went ${LENGTHS.map((l) => cell(l, "hyphen").caught_at_drop).join(", ")} of 50 across the five bands, other letters-only names ${LENGTHS.map((l) => cell(l, "letters").caught_at_drop).join(", ")}, and word names (after the 4-5 band) ${LENGTHS.slice(1).map((l) => cell(l, "words").caught_at_drop).join(", ")}.`,
        },
        {
          type: "p",
          text: `How it was measured: about 50 names were drawn at random for each combination of SnapNames join-by date (taken as the expected deletion date, which the recheck confirmed for ${span}), length band and character type from the ${n(r.frame.comRows)} .com rows in [the SnapNames deleting list](https://www.snapnames.com/file_dl.sn?file=deletinglist.zip) downloaded December 5, 2026; its terms page returned HTTP 403, so the list was used only to draw the sample and is not republished. The ${n(all.n)} names deleted on ${span} were checked at Verisign RDAP before the run (last check ${beforeLast} UTC) and again at ${recheckFrom}-${recheckTo} UTC ${drop}. The rates in these two tables are unweighted sample rates; because the sample over-represents word, hyphen and digit names and under-represents letters-only names without a word split of 6 or more characters, the list-weighted share caught within the hour is lower, ${pct(weighted.caught_pct)} (95% range ${all.weighted_ci95_low}-${all.weighted_ci95_high}%, effective sample size ${all.effective_n}), and the weighted share still unregistered is ${pct(weighted.unregistered_pct)} (the weighted share registered by the recheck, ${pct(all.weighted_gone_pct)}, has a 95% range of ${all.weighted_gone_ci95_low}-${all.weighted_gone_ci95_high}%). The 95% ranges are Wilson intervals; for weighted rates they use the Kish effective sample size (sum of weights squared over the sum of squared weights), shown as effective_n in the data file.`,
        },
        {
          type: "p",
          text: `Inside the window, the median catch came about ${Math.round(r.speedSecondsAfterFirstCatch.median / 60)} minutes after the first one, 90% within ${Math.round(r.speedSecondsAfterFirstCatch.p90 / 60)} minutes and the last after ${Math.round(r.speedSecondsAfterFirstCatch.max / 60)}; the ${later} names registered later were created between ${hm(r.laterWindowUtc.first)} and ${hm(r.laterWindowUtc.last)} UTC, the first about ${Math.floor((Date.parse(r.laterWindowUtc.first) - Date.parse(`${r.laterWindowUtc.first.slice(0, 10)}T13:00:00Z`)) / 60000)} minutes after the walkthrough's 13:00 UTC start ${drop}. Two limits of "caught at the drop": the ${r.dropWindowMinutes}-minute window starts at the first new registration among the sampled names, not at each name's own deletion, which RDAP does not show in advance (it shows a deletion only afterwards, as a 404); and it counts any registration in that hour, including ordinary hand registrations at retail registrars, not only drop-catch systems.`,
        },
        {
          type: "table",
          caption: `Who registered the ${caughtTotal} names caught within the hour, grouped by the RDAP server that IANA lists for each registrar ID, a proxy for a shared operator or back end rather than proof of common ownership; only hosts in a fixed label list get their own row; counts and shares are of sampled catches and are not weighted, and the sample over-represents word, hyphen and digit names, so they are not shares of all catches on the list ${cite("ianaRegistrarIds")}`,
          columns: ["Registrar group", "Caught", "Share", "Registrar IDs seen"],
          rows: [...named, ...(other ? [other] : [])].map((item) => [item.network === "Other registrars" ? "Other registrars (hosts not in this post's labelled list)" : item.network, String(item.caught_at_drop), `${netShare(item)}%`, String(item.distinctRegistrarIdsAmongCatches)]),
        },
        {
          type: "p",
          text: `${dc.network}'s ${dc.caught_at_drop} catches came through ${dc.distinctRegistrarIdsAmongCatches} different registrar IDs and ${gname.network}'s ${gname.caught_at_drop} through ${gname.distinctRegistrarIdsAmongCatches} ${drop}. A group's share of catches is not the chance that one customer's order wins there, and no sampled catch went to any registrar ID that IANA lists under Dynadot's RDAP server (Dynadot Inc and its numbered Dynadot LLCs) on ${span}; one day's sample cannot say whether Dynadot also catches through registrars listed under other hosts. catch.club says it places orders through over ${val("catchclub.platforms")} drop-catch platforms ${cite("catchclubHowItWorks")}, but does not name them, so this table cannot show which catches, if any, came through catch.club; they could appear under any group, including NameSilo.`,
        },
        {
          type: "table",
          caption: `Break-even: the smallest value to you at which a backorder beats waiting on average, at a hypothetical ${usd(ILLUSTRATIVE_CHARGE)} catch charge (no .com charge could be verified) against ${comRegister} by hand ${cite("dynadotTlds")}`,
          columns: ["Name type", "Caught within the hour, weighted (95% range)", "Break-even value", "Across that range"],
          rows: Object.values(G).map((row) => [row.group.charAt(0).toUpperCase() + row.group.slice(1), `${pct(row.weighted_caught_pct)} (${row.weighted_ci95_low}-${row.weighted_ci95_high}%)`, be(row), `${usd0(beAt(row.weighted_ci95_high))}-${usd0(beAt(row.weighted_ci95_low))}`]),
        },
        {
          type: "p",
          text: `How it is computed: with p the weighted share caught within the first hour, value V and catch charge C (the full amount charged on a catch, first-year registration included; for catch.club that is the commission plus registration), backordering is worth V - C and waiting is worth (1 - p) x (V - ${comRegister}), so a backorder wins only when V is above (C - (1 - p) x ${comRegister}) / p, rounded here to two significant figures.`,
        },
        {
          type: "p",
          text: `These are point estimates. Two assumptions push the true break-even up: that your backorder always wins when others want the name, and that a catch costs only C (a name several holders backordered at the same service goes to auction and costs more). One effect pushes it down: a name you want is probably more contested than the average list name. The last column repeats the calculation at both ends of the weighted rate's 95% range, using the effective sample size.`,
        },
        {
          type: "p",
          text: `If you register hours later instead, more names will be gone: use the dataset's \`weighted_gone_pct\` column (for word names ${pct(G.words.weighted_gone_pct)}), which lowers the break-even. Use your own catch charge: ${usd(ILLUSTRATIVE_CHARGE)} is a reader input, not a quoted price. DropCatch's Discount Club lets you name your own .com price, registration included, and is filled only when no Regular or partner backorder exists ${cite("dropcatchBackorders")}. It suits names you expect nobody else to backorder; the break-even formula does not apply to it.`,
        },
        {
          type: "p",
          text: `What each path costs: registering an uncaught name by hand costs ${comRegister} for a .com at Dynadot's regular rate ${cite("dynadotTlds")}. DropCatch and Dynadot charge nothing on a miss, and catch.club charges no fee on a miss but holds your prefund (whether it can be withdrawn is ${NOT_VERIFIED}); on a catch, catch.club charges a ${cc}% commission (the page does not say what the ${cc}% is taken from; ${NOT_VERIFIED}) plus registration, and in its auction the winning bid as well ${cite("catchclubResolved")}. DropCatch's and Dynadot's .com charges are ${NOT_VERIFIED}, and Park.io's ${usd(val("parkio.price"))} ${cite("parkioPricing")} does not apply because it lists no .com ${cite("parkioHome")}. Delivery differs too: DropCatch gives a sole backorder holder immediate ownership ${cite("dropcatchBackorders")}, Dynadot places the name in your account once the order is paid ${cite("dynadotBackorderService")}, and catch.club manages a caught name as trustee for its first ${val("catchclub.trusteeDays")} days before delivery, with restrictions lifted ${val("catchclub.whoisDays")} days after delivery ${cite("catchclubHowItWorks")}.`,
        },

        { type: "h2", id: "what-would-change-this-answer", text: "What would change this answer" },
        {
          type: "list",
          items: [
            `**Interest beyond type and length.** This sample did not measure traffic, links or brand matches, which can make any name contested; the rates are a base rate, not a forecast for one name.`,
            `**More deletion days.** Only the ${span} deletions (a Saturday) are measured here; new registrations in the first hour spanned ${firstCatch}-${lastCatch} UTC, and the run's true length was not observed. Weekday competition may differ. The list's other three cohorts (join-by dates December 6-8, 2026) were sampled and checked before deletion but are not in these numbers yet.`,
            `**A later recheck.** ${later} of ${n(all.n)} names were registered after the first hour and before ${recheckTo} UTC; a recheck a day or a week later would move some names from "still unregistered" to "registered later" ${drop}.`,
            `**Sampling error and other days.** The weighted rates in the break-even table rest on effective sample sizes under 200 names per row (${all.effective_n} for the overall rate), so their 95% ranges are wide ${drop}. They also assume December 5 was a typical day; variation between days is not included. Word names and short names may not differ at all.`,
            `**The list's coverage.** The SnapNames list held ${n(r.frame.comRows)} .com names for four days, which may not be every .com deletion.`,
          ],
        },

        { type: "h2", id: "faq", text: "Frequently asked questions" },
        {
          type: "faq",
          items: [
            {
              question: "Do short .com names always get caught at the drop?",
              answer: `Not in this sample: ${short.caught_at_drop} of ${short.n} names of 4-5 characters (${pct(short.caught_pct)}) were registered again within the hour, and ${short.unregistered} were still unregistered hours later ${drop}. Weighted, 4-5 character names were caught ${pct(short.weighted_caught_pct)} of the time and word names ${pct(G.words.weighted_caught_pct)}; the ranges overlap.`,
            },
            {
              question: "Is backordering at several services better than one?",
              answer: `Only if the services catch through different systems, and this post cannot say which do: catch.club, for one, uses platforms it does not name. Extra orders also tie up money, such as catch.club's prefund. This sample did not measure whether one buyer's odds rise with more orders.`,
            },
            {
              question: "Should I try to register a dropping name by hand at the exact drop time?",
              answer: `It costs only your time (and ${comRegister} if it works), but a name's deletion time is not shown in advance; first-hour registrations on ${span} were spread over ${firstCatch}-${lastCatch} UTC ${drop}. Backorder if the name is worth more than its row's break-even; otherwise register from about 13:00 UTC (observed on one day only).`,
            },
            {
              question: "What is the difference between caught at the drop and registered later?",
              answer: `Caught at the drop means the new registration was created within ${r.dropWindowMinutes} minutes of the first new registration among the sampled names. Registered later means after that but before the recheck: ${later} of ${n(all.n)} names here ${drop}. Neither tells you who registered it by hand and who used a catch system.`,
            },
          ],
        },
      ],
      sources: [
        "catchRatesData",
        "snapnamesDeletingList",
        "verisignRdap",
        "ianaRegistrarIds",
        "icannExpiryFaq",
        "catchclubResolved",
        "dropcatchBackorders",
        "dynadotPlaceBackorder",
        "dynadotTlds",
        "parkioHome",
        "parkioPricing",
        "nsqDropCatching",
        "nsqBackorder",
        "nsqPendingDeletePrepare",
        "nsDropTimes",
        "nsDropcatchSpeed",
        "dropcatchAuctions",
        "dynadotBackorderAuction",
        "dynadotBackorderService",
        "catchclubHowItWorks",
        "snapnamesFaq",
      ],
    };
  },
};
