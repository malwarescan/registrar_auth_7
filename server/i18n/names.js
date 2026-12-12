// Proper nouns that are never translated: registrars, platforms, registries, publishers and
// product/program names. They are masked as {n…} arguments so a translation re-inserts them
// verbatim, and they are the allow-list for the "no English left on a localized page" gate.
const NAMES = [
  "URL Snatcher",
  "NameSilo",
  "NameSilo Blog",
  "catch.club",
  "DropCatch",
  "Dynadot",
  "Park.io",
  "SnapNames",
  "NameJet",
  "GoDaddy",
  "GoDaddy Auctions",
  "NameBright",
  "NameBright.com",
  "Name.com",
  "Namecheap",
  "Sedo",
  "Afternic",
  "Dan.com",
  "Pool.com",
  "ICANN",
  "ICANN Lookup",
  "ICANN Compliance",
  "IANA",
  "Verisign",
  "VeriSign",
  "Identity Digital",
  "NIC.IO",
  "CO Registry",
  "Google",
  "Wayback Machine",
  "Internet Archive",
  "Ahrefs",
  "Majestic",
  "Discount Club",
  "Account Lock",
  "Expired Registration Recovery Policy",
  "ERRP",
  "UDRP",
];

function properNouns() {
  return NAMES.slice();
}

module.exports = { NAMES, properNouns };
