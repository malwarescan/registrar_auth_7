// Committed translation catalogs: masked English key → translation template
// (server/i18n/content/<locale>.json). Never generated at request time. A key with no entry is a miss:
// the English text is rendered inside lang="en" and the miss is recorded; the i18n gates fail on any
// miss for an enabled page.
const fs = require("fs");
const path = require("path");
const { LOCALES } = require("./config");
const { renderText, segmentOf } = require("./segments");
const { t } = require("./messages");

function loadCatalog(locale) {
  const file = path.join(__dirname, "content", `${locale}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

const CATALOGS = Object.fromEntries(LOCALES.map((locale) => [locale, loadCatalog(locale)]));

const misses = new Map();
function recordMiss(miss) {
  const id = `${miss.locale}\u0000${miss.key}`;
  if (!misses.has(id)) misses.set(id, miss);
}
function drainMisses() {
  const out = [...misses.values()];
  misses.clear();
  return out;
}

const used = new Set();
function usedKeys() {
  return used;
}

function lookup(locale, key) {
  used.add(key);
  return CATALOGS[locale][key];
}

/** Quotation marks per language: Spanish «…», Brazilian Portuguese “…”, German „…“. */
const QUOTE_MARKS = { es: ["«", "»"], "pt-br": ["“", "”"], de: ["„", "“"] };

function quoteTranslation(inner, locale, context) {
  const translated = translatePlain(inner, locale, { ...context, where: `${context.where}:quote` }).text;
  const [open, close] = QUOTE_MARKS[locale];
  return `(${t(locale, "i18n.translationLabel")} ${open}${translated}${close})`;
}

function quoteText(locale, context) {
  return (arg) => `${arg.raw} ${quoteTranslation(arg.inner, locale, context)}`;
}

/**
 * Translate a plain string (attributes, metadata, JSON-LD, Markdown). Letterless strings come back
 * with numbers and prices reformatted only when `formatBare` is set (visible text), never in data.
 */
function translatePlain(text, locale, context) {
  if (!text || !String(text).trim()) return { text, missing: false };
  const segment = segmentOf(String(text));
  if (!segment.hasWords) {
    return { text: context.formatBare ? renderText(segment.key, segment.args, locale, undefined, quoteText(locale, context)) : text, missing: false };
  }
  const template = lookup(locale, segment.key);
  if (template == null) {
    recordMiss({ locale, key: segment.key, example: String(text), path: context.path, where: context.where });
    return { text, missing: true };
  }
  const leading = /^\s/.test(text) ? " " : "";
  const trailing = /\s$/.test(text) ? " " : "";
  return { text: `${leading}${renderText(template, segment.args, locale, undefined, quoteText(locale, context))}${trailing}`, missing: false };
}

module.exports = { CATALOGS, recordMiss, drainMisses, usedKeys, lookup, translatePlain, quoteTranslation, quoteText, QUOTE_MARKS };
