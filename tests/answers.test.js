// Gates for /answers (citations/tld_hubs/analysis/answer-hubs-2026-12-09/SPEC.md):
// data-prose parity, no "best", counter-interest, FAQ length 25-65 words,
// official dated sources, price freshness, schema, Markdown, sitemap, llms.txt,
// pillar links and the /answers index.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const { EVIDENCE, SOURCES, FACTS, NOT_VERIFIED, numbersIn } = require("../server/answers/evidence");
const { FILLER_PATTERN } = require("../server/blank-cell");
const { ANSWERS, PILLAR, listAnswers, getAnswer } = require("../server/answers/answers-content");
const { renderAnswerPage, renderAnswerMarkdown, renderAnswersIndexPage, resolveAnswerRoute, pageSourceKeys, checkedDate } = require("../server/renderers/answers-renderer");
const { renderGuidePage, renderGuideMarkdown } = require("../server/renderers/guides-renderer");
const { getGuide } = require("../server/guides/guide-content");
const { getCoreSitemapPaths, buildCoreSitemap } = require("../server/sitemap");
const { isOwnerUrl, isOwnerHomepage } = require("../server/blog/store");

const BASE = "https://urlsnatcher.com";
const ROOT = path.join(__dirname, "..");
const DAY_MS = 86400000;
const words = (text) => text.trim().split(/\s+/).length;

function jsonLdNodes(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((match) => {
    const parsed = JSON.parse(match[1]);
    return parsed["@graph"] || [parsed];
  });
}

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

/** Numbers a page may print: values of the facts it read, their sources' HTTP status, dates, and counts it derived from data. */
function allowedNumbers(answer) {
  const allowed = new Set(answer.derived);
  for (const id of answer.usedFacts) {
    const fact = FACTS.get(id);
    numbersIn(fact.value).forEach((n) => allowed.add(n));
    numbersIn(fact.checked).forEach((n) => allowed.add(n));
    if (SOURCES[fact.source].status) allowed.add(SOURCES[fact.source].status);
  }
  numbersIn(answer.modified).forEach((n) => allowed.add(n));
  return allowed;
}

function printedNumbers(text) {
  // Extensions and the brand name 101domain are not figures.
  return [...text.replace(/\.(com|net|org)\b/g, "").replace(/\b101domain\b/g, "").matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
}

test("answers: one page per question, unique slugs, H1 is the question without 'best'", () => {
  const answers = listAnswers();
  assert.ok(answers.length >= 10, `${answers.length} answers`);
  assert.equal(new Set(answers.map((answer) => answer.slug)).size, answers.length);
  assert.equal(new Set(answers.map((answer) => answer.question.toLowerCase())).size, answers.length);
  for (const answer of answers) {
    assert.match(answer.slug, /^[a-z0-9-]+$/);
    assert.doesNotMatch(answer.slug, /best/);
    assert.ok(answer.question.endsWith("?"), answer.slug);
    assert.ok(answer.title.length <= 60, `${answer.slug}: title ${answer.title.length} characters`);
    assert.ok(answer.description.length >= 100 && answer.description.length <= 165, `${answer.slug}: description ${answer.description.length}`);
    const html = renderAnswerPage(answer.slug, BASE);
    assert.equal(html.match(/<h1>([\s\S]*?)<\/h1>/)[1], answer.question.replace(/'/g, "&#39;"));
    assert.equal((html.match(/<h1>/g) || []).length, 1);
  }
});

test("gate: no 'best' anywhere on answer pages, their Markdown or the index", () => {
  const pages = [renderAnswersIndexPage(BASE), ...listAnswers().flatMap((answer) => [renderAnswerPage(answer.slug, BASE), renderAnswerMarkdown(answer.slug, BASE)])];
  for (const page of pages) assert.doesNotMatch(visibleText(page), /\bbest\b/i);
});

test("answer-first: 40-60 words, generated from data, with the check date", () => {
  for (const answer of listAnswers()) {
    const count = words(answer.answer);
    assert.ok(count >= 40 && count <= 60, `${answer.slug}: answer is ${count} words`);
    assert.ok(answer.answer.includes(checkedDate(answer)), `${answer.slug}: check date in the answer`);
    const html = renderAnswerPage(answer.slug, BASE);
    // The answer is the first paragraph after the H1 and the page actions.
    const afterH1 = html.slice(html.indexOf("</h1>"));
    assert.ok(afterH1.indexOf('class="guide-answer"') < afterH1.indexOf('class="guide-next"'));
    assert.ok(html.includes(`<p class="guide-answer">${answer.answer.replace(/&/g, "&amp;").replace(/'/g, "&#39;")}</p>`), answer.slug);
  }
});

test("gate: data-prose parity, every number printed traces to a fact the page read", () => {
  for (const answer of listAnswers()) {
    const allowed = allowedNumbers(answer);
    const texts = [answer.answer, answer.description, ...answer.faqs.flatMap((faq) => [faq.q, faq.a]), answer.table.caption, ...answer.table.columns, ...answer.table.rows.flatMap((row) => row.cells), ...(answer.tagNotes || []), answer.crossLink ? answer.crossLink.text : ""];
    for (const text of texts) {
      for (const number of printedNumbers(text)) assert.ok(allowed.has(number), `${answer.slug}: ${number} in "${text.slice(0, 90)}" is not in its facts`);
    }
    // The source text in the code never hardcodes a fact: no digits in the template strings.
    for (const id of answer.usedFacts) assert.ok(FACTS.has(id), `${answer.slug}: ${id}`);
  }
  // Superlatives are computed: the restore answer names the lowest and highest stated amounts.
  const restore = getAnswer("cheapest-domain-restore-fee");
  const amounts = restore.table.rows
    .map((row) => ({ name: row.cells[0], value: row.cells[1] }))
    .filter((row) => /^\$\d+(\.\d+)?$/.test(row.value))
    .map((row) => ({ ...row, n: Number(row.value.slice(1)) }))
    .sort((a, b) => a.n - b.n);
  assert.match(restore.answer, new RegExp(`${amounts[0].name} is lowest at \\${amounts[0].value}`));
  assert.match(restore.answer, new RegExp(`${amounts.at(-1).name} highest at \\${amounts.at(-1).value}`));
  assert.match(restore.answer, new RegExp(`^As of [0-9-]+, ${amounts.length} of the ${restore.table.rows.length} registrars`));
});

test("gate: 'only' and 'lowest/highest' claims are computed over every provider in the data, or scoped", () => {
  const { groupFacts, usd } = require("../server/answers/evidence");
  const SCOPE = /\b(of these|of the|of \d+|among)\b/i;
  const SUPERLATIVE = /(?<!-)\b(lowest|highest|cheapest|longest|shortest)\b/i;
  // "only Dynadot states one", "only catch.club's states ..." : a provider singled out.
  const ONLY_PROVIDER = /\bonly [A-Za-z][\w.]*('s)? (states?|publishes|lists|offers)\b/i;
  // Restore-price superlatives without "of these" must match the min/max over the whole group.
  const prices = groupFacts("comRestorePrice")
    .map((id) => FACTS.get(id))
    .filter((fact) => typeof fact.value === "number" && fact.unit === "USD")
    .map((fact) => fact.value);
  const [low, high] = [usd(Math.min(...prices)), usd(Math.max(...prices))];
  for (const answer of listAnswers()) {
    const texts = [answer.answer, ...answer.faqs.map((faq) => faq.a)];
    for (const sentence of texts.flatMap((text) => text.split(/(?<=[.;])\s+(?=[A-Z])/))) {
      if (SUPERLATIVE.test(sentence) || ONLY_PROVIDER.test(sentence)) {
        assert.match(sentence, SCOPE, `${answer.slug}: unscoped claim "${sentence}"`);
      }
      if (/\blowest\b/i.test(sentence) && /restore|\$/.test(sentence) && !/\bof these\b/i.test(sentence)) {
        assert.ok(sentence.includes(low), `${answer.slug}: "lowest" restore claim is not the minimum over every provider (${low}): "${sentence}"`);
      }
      if (/(?<!-)\bhighest\b/i.test(sentence) && /restore|\$/.test(sentence) && !/\bof these\b/i.test(sentence)) {
        assert.ok(sentence.includes(high), `${answer.slug}: "highest" restore claim is not the maximum over every provider (${high}): "${sentence}"`);
      }
    }
  }
  // Every restore price and renewal-inclusion fact in the evidence has a row on the restore-fee answer.
  const restore = getAnswer("cheapest-domain-restore-fee");
  for (const id of [...groupFacts("comRestorePrice"), ...groupFacts("comRestoreRenewal")]) assert.ok(restore.usedFacts.includes(id), `restore-fee answer does not read ${id}`);
  // Where no page states whether a renewal year is included, the fact stays Not verified in the evidence and the cell is blank.
  const column = restore.table.columns.indexOf("Includes a renewal year?");
  assert.ok(column > 0);
  for (const [name, id] of [["Epik", "epik.restoreRenewal"], ["Gandi", "gandi.restoreRenewal"], ["IONOS", "ionos.restoreRenewal"], ["NearlyFreeSpeech.NET", "nfs.restoreRenewal"]]) {
    assert.equal(FACTS.get(id).value, NOT_VERIFIED, name);
    assert.equal(restore.table.rows.find((row) => row.cells[0] === name).cells[column], "", name);
  }
  // catch.club's trustee period is shown wherever catch.club is in a table.
  for (const slug of ["pending-delete-domains", "expired-domain-auctions"]) {
    const row = getAnswer(slug).table.rows.find((item) => item.cells[0].startsWith("catch.club"));
    assert.ok(row.cells.some((cell) => cell.includes(`first ${FACTS.get("catchclub.trusteeDays").value} days`)), slug);
  }
});

test("templates: answer content has no hardcoded figures outside the evidence file", () => {
  const source = fs.readFileSync(path.join(ROOT, "server", "answers", "answers-content.js"), "utf8");
  const templates = [...source.matchAll(/`([^`]*)`/g)].map((match) => match[1].replace(/\$\{[^}]*\}/g, ""));
  for (const template of templates) {
    const stripped = template.replace(/\.(com|net|org)\b/g, "");
    assert.doesNotMatch(stripped, /\d/, `hardcoded number in template: ${template.slice(0, 80)}`);
  }
});

test("evidence: every fact and row cites an official source fetched for this build, with its quote", () => {
  const OFFICIAL = /(^|\.)(icann\.org|verisign\.com|pir\.org|cloudflare\.com|dynadot\.com|epik\.com|gandi\.net|ionos\.com|namecheap\.com|namesilo\.com|nearlyfreespeech\.net|porkbun\.com|wordpress\.com|catch\.club|dropcatch\.com|park\.io|godaddy\.com|snapnames\.com|namejet\.com|101domain\.com|dnsimple\.com|dreamhost\.com|enom\.com|greengeeks\.com|hostinger\.com|hover\.com|iwantmyname\.com|name\.com|ovhcloud\.com|squarespace\.com)$/;
  for (const [key, source] of Object.entries(SOURCES)) {
    const host = new URL(source.url).hostname;
    assert.match(host, OFFICIAL, `${key}: ${host} is not an official ICANN, registry or provider host`);
    assert.match(source.checked, /^\d{4}-\d{2}-\d{2}$/, key);
    assert.ok(!isOwnerHomepage(source.url), `${key}: owner homepage`);
  }
  for (const fact of EVIDENCE.facts) {
    assert.ok(SOURCES[fact.source], `${fact.id}: unknown source ${fact.source}`);
    assert.ok(fact.quote && fact.quote.length > 20, `${fact.id}: quote`);
    assert.equal(fact.checked, SOURCES[fact.source].checked, `${fact.id}: checked date matches the source fetch`);
    // A source that refused the request (bot challenge, 403) can only back "Not verified".
    if (SOURCES[fact.source].status) assert.equal(fact.value, NOT_VERIFIED, `${fact.id}: value from a page that refused the request`);
  }
  for (const answer of listAnswers()) {
    for (const row of answer.table.rows) {
      assert.ok(row.sources.length >= 1 && row.sources.every((key) => SOURCES[key]), `${answer.slug}: ${row.cells[0]}`);
      assert.equal(row.cells.length, answer.table.columns.length, `${answer.slug}: ${row.cells[0]} cell count`);
    }
    for (const key of pageSourceKeys(answer)) assert.ok(SOURCES[key], key);
  }
});

test("gate: price freshness, every fact a page reads was checked within 30 days of the page's update", () => {
  for (const answer of listAnswers()) {
    for (const id of answer.usedFacts) {
      const fact = FACTS.get(id);
      const age = (Date.parse(answer.modified) - Date.parse(fact.checked)) / DAY_MS;
      assert.ok(age >= 0 && age <= 30, `${answer.slug}: ${id} checked ${fact.checked}, page updated ${answer.modified}`);
    }
    assert.ok(answer.modified >= checkedDate(answer), `${answer.slug}: updated before its newest check`);
  }
});

test("gate: unknown values stay Not verified in the data, are blank cells in the built answer and are never printed as a mark or number", () => {
  for (const answer of listAnswers()) {
    const html = renderAnswerPage(answer.slug, BASE);
    const unknownCells = answer.table.rows.flatMap((row) => row.cells.slice(1)).filter((cell) => cell === "");
    if (unknownCells.length) assert.match(html, /<td><\/td>/, `${answer.slug}: unknown values render as blank cells`);
    // The built answer never carries the "Not verified" marker itself (owner rule 2026-12-15).
    assert.doesNotMatch(JSON.stringify([answer.answer, answer.table, answer.faqs]), /Not verified|Not on the pages|not on this page/i, answer.slug);
    for (const row of answer.table.rows) {
      for (const cell of row.cells.slice(1)) {
        if (cell === "") continue;
        // Any other cell carries only sourced text: no filler, and no price for an unknown value.
        assert.doesNotMatch(cell, FILLER_PATTERN, `${answer.slug}: ${row.cells[0]}`);
      }
    }
  }
  // NameSilo's own unknowns are blank exactly like everyone else's (counter-interest).
  const restoreRow = getAnswer("cheapest-domain-restore-fee").table.rows.find((row) => row.cells[0] === "NameSilo");
  assert.equal(restoreRow.cells[1], "");
  const handlingRow = getAnswer("how-registrars-handle-expired-domains").table.rows.find((row) => row.cells[0] === "NameSilo");
  assert.equal(handlingRow.cells[3], "");
  // Namecheap's restore price is unknown, so its cell holds only the sourced ICANN fee.
  const namecheap = getAnswer("how-registrars-handle-expired-domains").table.rows.find((row) => row.cells[0] === "Namecheap");
  assert.match(namecheap.cells[3], /^Plus a \$\d+\.\d{2} ICANN fee$/);
});

test("gate: counter-interest, no page is an ad for NameSilo", () => {
  for (const answer of listAnswers()) {
    // NameSilo is never named as the lowest, longest or first choice.
    assert.doesNotMatch(answer.answer, /NameSilo (is|states the) (lowest|longest|cheapest)/, answer.slug);
    // Every page carries one FAQ that states a NameSilo or URL Snatcher limit.
    assert.ok(answer.faqs.some((faq) => /NameSilo|URL Snatcher/.test(faq.q) && /\b(No|Not)\b/.test(faq.a)), `${answer.slug}: counter-interest FAQ`);
    const html = renderAnswerPage(answer.slug, BASE);
    assert.doesNotMatch(visibleText(html), /that's us|#1\b|recommended|we're biased/i, answer.slug);
    // Third person: no first-person "we" or "our" outside quotes.
    for (const text of [answer.answer, ...answer.faqs.map((faq) => faq.a), ...answer.table.rows.flat()]) {
      if (typeof text === "string") assert.doesNotMatch(text, /\b(we|our)\b/i, `${answer.slug}: ${text.slice(0, 60)}`);
    }
    // Rows are alphabetical.
    const names = answer.table.rows.map((row) => row.cells[0].toLowerCase());
    if (answer.table.columns[0] !== "Stage" && answer.table.columns[0] !== "Step" && answer.table.columns[0] !== "What" && answer.table.columns[0] !== "Reason" && answer.table.columns[0] !== "Situation" && answer.table.columns[0] !== "Registry or policy") {
      assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), `${answer.slug}: alphabetical rows`);
    }
  }
});

test("gate: FAQs, 3-5 per page, each 25-65 words, mirrored in FAQPage JSON-LD", () => {
  for (const answer of listAnswers()) {
    assert.ok(answer.faqs.length >= 3 && answer.faqs.length <= 5, `${answer.slug}: ${answer.faqs.length} FAQs`);
    for (const faq of answer.faqs) {
      const count = words(faq.a);
      assert.ok(count >= 25 && count <= 65, `${answer.slug}: "${faq.q}" is ${count} words`);
      assert.ok(faq.q.endsWith("?"));
      assert.doesNotMatch(faq.q, /\bbest\b/i);
    }
    const faqNode = jsonLdNodes(renderAnswerPage(answer.slug, BASE)).find((node) => node["@type"] === "FAQPage");
    assert.deepEqual(faqNode.mainEntity.map((item) => item.name), answer.faqs.map((faq) => faq.q));
    assert.deepEqual(faqNode.mainEntity.map((item) => item.acceptedAnswer.text), answer.faqs.map((faq) => faq.a));
  }
});

test("page: no disclosure line, evidence table, how it was checked, pillar link up top and at the end, related answers", () => {
  for (const answer of listAnswers()) {
    const html = renderAnswerPage(answer.slug, BASE);
    assert.doesNotMatch(html, /guide-disclosure|Disclosure:/);
    assert.match(html, /<h2 id="evidence">/);
    assert.match(html, /<h2 id="how-this-was-checked">How this was checked<\/h2>/);
    assert.ok(html.includes("<th scope=\"col\">Source, checked</th>"));
    assert.equal((html.match(/<tbody>[\s\S]*?<\/tbody>/)[0].match(/<tr[\s>]/g) || []).length, answer.table.rows.length);
    const pillar = getGuide(answer.pillar);
    assert.ok(pillar && pillar.hub, `${answer.slug}: pillar is a hub guide`);
    const pillarLinks = html.split(`Full comparison: <a href="/guides/${pillar.slug}">`).length - 1;
    assert.equal(pillarLinks, 2, `${answer.slug}: pillar link near the top and at the end`);
    assert.ok(html.indexOf(`href="/guides/${pillar.slug}"`) < html.indexOf('id="evidence"'));
    assert.ok(answer.related.length >= 2 && answer.related.length <= 4, answer.slug);
    for (const slug of answer.related) {
      assert.ok(getAnswer(slug), `${answer.slug}: related ${slug}`);
      assert.notEqual(slug, answer.slug);
      assert.ok(html.includes(`href="/answers/${slug}"`), `${answer.slug}: links ${slug}`);
    }
  }
});

test("schema: Article, FAQPage and BreadcrumbList with canonical URL and citations", () => {
  for (const answer of listAnswers()) {
    const html = renderAnswerPage(answer.slug, BASE);
    const canonical = `${BASE}/answers/${answer.slug}`;
    assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}" />`));
    assert.match(html, /<meta name="robots" content="index,follow" \/>/);
    const nodes = jsonLdNodes(html);
    const types = nodes.map((node) => node["@type"]).sort();
    assert.deepEqual(types, ["Article", "BreadcrumbList", "FAQPage", "Organization", "Organization", "WebSite"]);
    const article = nodes.find((node) => node["@type"] === "Article");
    assert.equal(article["@id"], `${canonical}#article`);
    assert.equal(article.headline, answer.question);
    assert.equal(article.dateModified, answer.modified);
    assert.deepEqual(article.publisher, { "@id": `${BASE}/#organization` });
    const body = html.slice(html.indexOf("<article>"), html.indexOf("</article>"));
    const hrefs = [...body.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    assert.deepEqual(new Set(article.citation.map((item) => item.url)), new Set(hrefs));
    const crumbs = nodes.find((node) => node["@type"] === "BreadcrumbList");
    assert.deepEqual(crumbs.itemListElement.map((item) => item.item), [`${BASE}/`, `${BASE}/answers`, canonical]);
    assert.doesNotMatch(html, /localhost/);
  }
});

test("owner links: only on pages flagged linkOwner (25-35% of answers), each with 2+ neutral authorities", () => {
  const NEUTRAL_AUTHORITY = /(^|\.)(icann\.org|iana\.org|rfc-editor\.org)$/;
  const answers = listAnswers();
  const linking = answers.filter((answer) => answer.linkOwner === true);
  const share = linking.length / answers.length;
  assert.ok(share >= 0.25 && share <= 0.35, `owner-link share ${linking.length}/${answers.length}`);
  for (const answer of answers) {
    const html = renderAnswerPage(answer.slug, BASE);
    const body = html.slice(html.indexOf("<article>"), html.indexOf("</article>"));
    const hrefs = [...body.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    const owner = hrefs.filter(isOwnerUrl);
    if (answer.linkOwner) {
      assert.ok(owner.length >= 1, `${answer.slug}: flagged linkOwner but links no owner page`);
      assert.ok(new Set(hrefs.filter((href) => NEUTRAL_AUTHORITY.test(new URL(href).hostname))).size >= 2, `${answer.slug}: 2+ neutral authorities`);
    } else {
      assert.deepEqual(owner, [], `${answer.slug}: owner links on a page not flagged linkOwner`);
      assert.doesNotMatch(renderAnswerMarkdown(answer.slug, BASE), /\]\(https:\/\/(www\.)?(namesilo\.com|catch\.club)/, answer.slug);
    }
  }
});

test("Markdown alternate: route, alternate link, same answer, table rows and FAQs", () => {
  for (const answer of listAnswers()) {
    assert.deepEqual(resolveAnswerRoute(`/answers/${answer.slug}.md`), { type: "markdown", slug: answer.slug });
    assert.deepEqual(resolveAnswerRoute(`/answers/${answer.slug}`), { type: "answer", slug: answer.slug });
    const html = renderAnswerPage(answer.slug, BASE);
    assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="/answers/${answer.slug}.md" />`));
    assert.ok(html.includes(`data-copy-md="/answers/${answer.slug}.md"`));
    const md = renderAnswerMarkdown(answer.slug, BASE);
    assert.ok(md.startsWith(`# ${answer.question}\n`));
    assert.ok(md.includes(answer.answer));
    assert.ok(md.includes(`${BASE}/answers/${answer.slug}`));
    assert.equal((md.match(/^\| (?!---)/gm) || []).length, answer.table.rows.length + 1, `${answer.slug}: Markdown table rows`);
    for (const faq of answer.faqs) assert.ok(md.includes(`### ${faq.q}\n\n${faq.a}`));
    assert.doesNotMatch(md, /Disclosure:/, answer.slug);
  }
  assert.deepEqual(resolveAnswerRoute("/answers"), { type: "index" });
  assert.deepEqual(resolveAnswerRoute("/answers/"), { type: "index" });
  assert.equal(resolveAnswerRoute("/answers/not-an-answer"), null);
  assert.equal(resolveAnswerRoute("/answers/../index.html"), null);
});

test("index: /answers groups every answer under its pillar link, with CollectionPage schema", () => {
  const html = renderAnswersIndexPage(BASE);
  assert.match(html, new RegExp(`<link rel="canonical" href="${BASE}/answers" />`));
  const pillars = [...new Set(listAnswers().map((answer) => answer.pillar))];
  for (const pillar of pillars) assert.ok(html.includes(`<h2 id="${pillar}"><a href="/guides/${pillar}">`), pillar);
  for (const answer of listAnswers()) assert.ok(html.includes(`href="/answers/${answer.slug}"`), answer.slug);
  const collection = jsonLdNodes(html).find((node) => node["@type"] === "CollectionPage");
  assert.equal(collection.mainEntity.itemListElement.length, listAnswers().length);
});

test("pillar: the hub guide links down to every answer in a server-rendered Answers block", () => {
  const html = renderGuidePage(PILLAR, BASE);
  const block = html.slice(html.indexOf('<h2 id="answers">'), html.indexOf('<h2 id="related-guides">'));
  assert.ok(block.length > 0, "Answers block before Related guides");
  for (const answer of listAnswers().filter((item) => item.pillar === PILLAR)) assert.ok(block.includes(`<a href="/answers/${answer.slug}">`), answer.slug);
  assert.ok(html.includes('<a href="#answers">Answers</a>'), "contents link");
  const md = renderGuideMarkdown(PILLAR, BASE);
  assert.match(md, /^## Answers$/m);
  for (const answer of listAnswers()) assert.ok(md.includes(`(${BASE}/answers/${answer.slug})`), answer.slug);
});

test("discovery: sitemap and llms.txt list /answers and every answer page", () => {
  const paths = getCoreSitemapPaths();
  assert.ok(paths.includes("/answers"));
  const xml = buildCoreSitemap({ port: 4173, isProduction: true });
  const llms = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
  for (const answer of listAnswers()) {
    assert.ok(paths.includes(`/answers/${answer.slug}`), answer.slug);
    assert.ok(xml.includes(`/answers/${answer.slug}</loc><lastmod>${answer.modified}</lastmod>`), `${answer.slug}: sitemap lastmod`);
    assert.ok(llms.includes(`/answers/${answer.slug}`), `${answer.slug}: llms.txt`);
  }
  assert.ok(llms.includes("`/answers`"));
});

test("blog posts are untouched: no blog post body links /answers (the shared site nav and footer may)", () => {
  const { listPublishedPosts } = require("../server/blog/posts");
  const { renderBlogPostPage } = require("../server/renderers/blog-renderer");
  const withoutChrome = (html) => html.replace(/<header class="site-header[\s\S]*?<\/header>/, "").replace(/<footer class="site-footer[\s\S]*?<\/footer>/, "");
  for (const post of listPublishedPosts()) assert.doesNotMatch(withoutChrome(renderBlogPostPage(post.slug, BASE) || ""), /\/answers/, post.slug);
});

test("answer definitions are complete", () => {
  for (const answer of ANSWERS) {
    for (const key of ["slug", "question", "title", "description", "related", "build"]) assert.ok(answer[key], `${answer.slug}: ${key}`);
  }
});

test("expired, redemption and stuck answers summarise the 21-registrar timeline records with their key numbers, with no link to the sister site", () => {
  // No-links plan 2026-12-16: urlsnatcher merges into backorderguide/dropcatchguide after the 22 Dec read; until then the
  // summary stays (same numbers from the same evidence records) but dropcatchguide.com is no longer linked.
  const { TIMELINE_URL } = require("../server/answers/answers-content");
  const { groupFacts, usd } = require("../server/answers/evidence");
  const prices = groupFacts("comRestorePrice").map((id) => FACTS.get(id)).filter((fact) => typeof fact.value === "number");
  const low = usd(Math.min(...prices.map((fact) => fact.value)));
  const high = usd(Math.max(...prices.map((fact) => fact.value)));
  const restoreRows = getAnswer("cheapest-domain-restore-fee").table.rows.length;
  for (const slug of ["get-expired-domain-back", "domain-in-redemption-period", "domain-transfer-stuck", "domain-about-to-expire", "cheapest-domain-restore-fee", "longest-domain-grace-period", "how-registrars-handle-expired-domains"]) {
    const answer = getAnswer(slug);
    assert.ok(answer.crossLink, `${slug}: timeline summary`);
    assert.ok(answer.crossLink.text.includes(`The ${restoreRows}-registrar expiry timeline records`), slug);
    assert.ok(answer.crossLink.text.includes(low) && answer.crossLink.text.includes(high), `${slug}: restore range ${low}-${high}`);
    const html = renderAnswerPage(slug, BASE);
    assert.ok(html.includes('class="answer-crosslink"'), `${slug}: summary rendered`);
    assert.ok(!html.includes("dropcatchguide.com"), `${slug}: no dropcatchguide link`);
    assert.ok(!renderAnswerMarkdown(slug, BASE).includes(TIMELINE_URL), `${slug}: no Markdown link`);
  }
  assert.equal(restoreRows, 21);
});

test("about-to-expire FAQ counts the grace-period answer's registrars (was a stale 'five')", () => {
  const grace = getAnswer("longest-domain-grace-period").table.rows.length;
  const text = visibleText(renderAnswerPage("domain-about-to-expire", BASE));
  assert.ok(text.includes(`compares ${grace} registrars' stated windows`), `expected ${grace}`);
  assert.doesNotMatch(text, /five registrars/);
});

test("answer tags: computed restore-fee and grace badges, one per cell, with sentences and written rules", () => {
  const { groupFacts, usd } = require("../server/answers/evidence");
  const restore = getAnswer("cheapest-domain-restore-fee");
  const priced = restore.table.rows.filter((row) => /^\$\d/.test(row.cells[1])).map((row) => ({ name: row.cells[0], n: Number(row.cells[1].slice(1)) }));
  const min = Math.min(...priced.map((row) => row.n));
  const max = Math.max(...priced.map((row) => row.n));
  const tagged = (answer, slug) => answer.table.rows.filter((row) => (row.tags || []).some((tag) => tag.slug === slug)).map((row) => row.cells[0]);
  assert.deepEqual(tagged(restore, "lowest-restore-fee"), priced.filter((row) => row.n === min).map((row) => row.name));
  assert.deepEqual(tagged(restore, "highest-restore-fee"), priced.filter((row) => row.n === max).map((row) => row.name));
  // Every comRestorePrice number is on the table, so the tags cover the whole group.
  assert.equal(priced.length, groupFacts("comRestorePrice").filter((id) => typeof FACTS.get(id).value === "number").length);
  const grace = getAnswer("longest-domain-grace-period");
  const longs = tagged(grace, "longest-grace");
  const shorts = tagged(grace, "shortest-grace");
  assert.ok(longs.length >= 1 && shorts.length >= 1);
  for (const answer of [restore, grace]) {
    for (const row of answer.table.rows) assert.ok((row.tags || []).length <= 1, `${answer.slug}: ${row.cells[0]} one tag per row cell`);
    const share = answer.table.rows.filter((row) => (row.tags || []).length).length / answer.table.rows.length;
    assert.ok(share <= 0.45, `${answer.slug}: tags fire on ${share}`);
    const html = renderAnswerPage(answer.slug, BASE);
    assert.match(html, /<h3 id="how-tags-are-assigned">How tags are assigned<\/h3>/);
    assert.equal(answer.tagNotes.length, answer.tagRules.length);
    for (const note of answer.tagNotes) {
      assert.match(note, /\d{4}-\d{2}-\d{2}/, `${answer.slug}: check date beside the tag sentence`);
      assert.ok(html.includes(note.replace(/&/g, "&amp;").replace(/'/g, "&#39;")), note);
    }
    for (const row of answer.table.rows.filter((item) => item.tags)) {
      const tag = row.tags[0];
      assert.ok(html.includes(`data-tags="${tag.slug}"`), `${answer.slug}: data-tags`);
      assert.ok(html.includes(`class="tag tag-${tag.kind}" data-tag="${tag.slug}"`), `${answer.slug}: badge`);
      assert.equal(tag.kind, /^(lowest|longest)/.test(tag.slug) ? "positive" : "warning");
    }
  }
  assert.ok(restore.tagNotes[0].includes(usd(min)) && restore.tagNotes[1].includes(usd(max)));
  assert.ok(grace.tagNotes[0].includes(longs.join(" and ")) || longs.every((name) => grace.tagNotes[0].includes(name)));
});
