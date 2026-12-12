// Chrome strings (banner, footer note, language links, translation label) per locale, with simple
// {name} arguments. Page content goes through the segment catalogs in content/<locale>.json.
const en = require("./messages/en.json");
const es = require("./messages/es.json");
const ptBr = require("./messages/pt-br.json");
const de = require("./messages/de.json");

const MESSAGES = { en, es, "pt-br": ptBr, de };

/** How each language names itself in running text. */
const LANGUAGE_IN_TEXT = { en: "English", es: "español", "pt-br": "português", de: "Deutsch" };

function t(locale, id, values = {}) {
  const source = MESSAGES[locale]?.[id] ?? MESSAGES.en[id];
  if (source == null) throw new Error(`Unknown message ${id}`);
  return source.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
}

module.exports = { MESSAGES, LANGUAGE_IN_TEXT, t };
