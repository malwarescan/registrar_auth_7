const { LOCALE_INFO } = require("./config");

// Prices are always the published USD (never converted); only the display format follows the locale
// ("19,99 US$" es, "US$ 19,99" pt-BR, "19,99 $" de). Machine values keep dot decimals and USD.
const intl = (locale) => LOCALE_INFO[locale].intl;

function formatUsd(amount, locale, fractionDigits) {
  const digits = fractionDigits ?? (Number.isInteger(amount) ? 0 : 2);
  return new Intl.NumberFormat(intl(locale), { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
}

function formatNumber(value, locale, options = {}) {
  const digits = options.fractionDigits ?? 0;
  return new Intl.NumberFormat(intl(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: options.grouping ?? false }).format(value);
}

function formatPercent(value, locale, fractionDigits = 0) {
  return new Intl.NumberFormat(intl(locale), { style: "percent", minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value / 100);
}

function formatDate(iso, locale, style = "long") {
  if (style === "iso") return iso;
  const date = new Date(iso.length === 7 ? `${iso}-01T00:00:00Z` : iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  const options =
    style === "month-year"
      ? { month: "long", year: "numeric", timeZone: "UTC" }
      : style === "medium"
        ? { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }
        : { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat(intl(locale), options).format(date);
}

function formatList(items, locale, type = "conjunction") {
  return new Intl.ListFormat(intl(locale), { style: "long", type }).format(items);
}

module.exports = { formatUsd, formatNumber, formatPercent, formatDate, formatList };
