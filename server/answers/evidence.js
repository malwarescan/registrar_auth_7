// Typed access to data/answers/evidence.json for /answers pages.
// Pages never hardcode a fact: they read it here, and every read is recorded so
// tests can check that each number a page prints comes from a fact it used.
const fs = require("fs");
const path = require("path");

const EVIDENCE = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data", "answers", "evidence.json"), "utf8"));
const SOURCES = EVIDENCE.sources;
const FACTS = new Map(EVIDENCE.facts.map((fact) => [fact.id, fact]));
const NOT_VERIFIED = "Not verified";

function getFact(id) {
  const fact = FACTS.get(id);
  if (!fact) throw new Error(`Unknown answers fact: ${id}`);
  return fact;
}

/** Fact ids in a group: the same measure across providers (e.g. every .com restore price read). */
function groupFacts(group) {
  return EVIDENCE.facts.filter((fact) => fact.group === group).map((fact) => fact.id);
}

/** $90, $100.92, $0.20: whole dollars without cents, otherwise two decimals. */
function usd(value) {
  const number = Number(value);
  return `$${Number.isInteger(number) ? number : number.toFixed(2)}`;
}

/** "26-35" for a [from, to] range, else the value itself. */
function range(value) {
  return Array.isArray(value) ? `${value[0]}-${value[1]}` : String(value);
}

/** Numbers in a value (a number, a range, a list, or digits inside a string). */
function numbersIn(value) {
  if (typeof value === "number") return [value];
  if (Array.isArray(value)) return value.flatMap(numbersIn);
  if (typeof value === "string") return [...value.matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  return [];
}

/**
 * A recording reader for one page build: ctx.v(id) returns a fact's value and
 * notes the fact (and its source) as used by the page.
 */
function createContext() {
  const used = new Set();
  const ctx = {
    used,
    fact(id) {
      used.add(id);
      return getFact(id);
    },
    v(id) {
      return ctx.fact(id).value;
    },
    /** The value, or "Not verified" when the record says so. */
    cell(id, format = (value) => String(value)) {
      const value = ctx.v(id);
      return value === NOT_VERIFIED ? NOT_VERIFIED : format(value);
    },
    usd: (id) => usd(ctx.v(id)),
    range: (id) => range(ctx.v(id)),
    src(id) {
      return ctx.fact(id).source;
    },
  };
  return ctx;
}

module.exports = { EVIDENCE, SOURCES, FACTS, NOT_VERIFIED, getFact, groupFacts, usd, range, numbersIn, createContext };
