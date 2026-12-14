// Comparison tables never print a missing fact as text ("Not verified",
// "Not stated", ...). The truth layers keep their "Not verified" marker so
// gates still block unsourced numbers; this turns that marker into a blank
// cell at render time. /methodology states once what a blank cell means.
const FILLER_PHRASES = ["not verified", "unverified", "not listed", "not stated", "not published", "not disclosed", "no record"];
const FILLER_PATTERN = new RegExp(`\\b(?:${FILLER_PHRASES.join("|")})\\b`, "i");
const FILLER_ONLY = new RegExp(`^\\s*(?:${FILLER_PHRASES.join("|")})\\.?\\s*$`, "i");
const BLANK_CELL_NOTE = "A cell is filled only from a source that states the value, with the date it was checked.";
// Body prose, FAQs and meta never describe a company by what it does not state
// ("X's fee is Not verified"); pages say only what sources state, and the
// methodology line above explains blanks. Verbatim quotes are exempt.
const LACK_PHRASES = ["not verified", "unverified", "not stated", "not published", "no record", "not checked"];
const LACK_PATTERN = new RegExp(`\\b(?:${LACK_PHRASES.join("|")})\\b`, "gi");

/** The cell, or "" when it holds only filler text. */
function blankFiller(cell) {
  return typeof cell === "string" && FILLER_ONLY.test(cell) ? "" : cell;
}

module.exports = { FILLER_PHRASES, FILLER_PATTERN, BLANK_CELL_NOTE, LACK_PHRASES, LACK_PATTERN, blankFiller };
