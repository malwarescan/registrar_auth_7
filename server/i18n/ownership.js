// The ownership line per locale (server/renderers/site-layout.js renders the English one in every
// footer). Localized pages must show exactly this sentence; tests/i18n.test.js pins it.
const OWNERSHIP_BY_LOCALE = {
  en: "URL Snatcher is run by NameSilo.",
  es: "URL Snatcher está gestionado por NameSilo.",
  "pt-br": "O URL Snatcher é administrado pela NameSilo.",
  de: "URL Snatcher wird von NameSilo betrieben.",
};

module.exports = { OWNERSHIP_BY_LOCALE };
