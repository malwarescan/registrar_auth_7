// Collector (not a gate): renders every enabled localized page, its metadata, JSON-LD and Markdown
// mirror, and writes every catalog miss (key + English example) to the given file. Used to build
// server/i18n/content/<locale>.json.   node scripts/i18n-collect.js out.json [locale]
const fs = require("fs");
const { ENABLED_ROUTES, LOCALES } = require("../server/i18n/config");
const { drainMisses, CATALOGS, usedKeys } = require("../server/i18n/catalog");
const { renderLocalized, renderLocalizedMarkdown } = require("../server/i18n/routes");

const SITE = "https://urlsnatcher.com";
const out = process.argv[2] || "i18n-misses.json";
const only = process.argv[3];
const misses = [];
for (const locale of only ? [only] : LOCALES) {
  for (const path of ENABLED_ROUTES[locale]) {
    renderLocalized(locale, path, SITE);
    renderLocalizedMarkdown(locale, path, SITE);
    misses.push(...drainMisses());
  }
}
fs.writeFileSync(out, JSON.stringify(misses, null, 1));
const unused = Object.keys(CATALOGS[only || "es"]).filter((key) => !usedKeys().has(key));
fs.writeFileSync(`${out}.unused.json`, JSON.stringify(unused, null, 1));
console.log(`${misses.length} misses, ${unused.length} unused keys`);
