// JSDoc types for /blog posts (BLOG-HARNESS.md Layer 0 and the owner's decision-post structure).

/**
 * Inline text supports [label](href), **bold** and `code`. Every price, day count or limit in it is
 * rendered from data/blog/facts.json or listed in the post's evidence pack (tests/blog.test.js).
 * @typedef {{ type: "p", text: string }
 *   | { type: "h2", id: string, text: string }
 *   | { type: "h3", id: string, text: string }
 *   | { type: "list", ordered?: boolean, items: string[] }
 *   | { type: "table", caption: string, columns: string[], rows: string[][] }
 *   | { type: "code", caption: string, language: string, code: string }
 *   | { type: "faq", items: Array<{ question: string, answer: string }> }} BlogBlock
 */

/**
 * @typedef {{ label: string, value: string, source: string, date: string }} EvidenceNumber
 * @typedef {{
 *   trigger: string,
 *   numbers: EvidenceNumber[],
 *   rejectedAlternatives: Array<{ option: string, why: string }>,
 *   artifacts: string[],
 * }} EvidencePack
 */

/**
 * @typedef {{
 *   lead: string[],
 *   blocks: BlogBlock[],
 *   sources: string[],
 * }} BlogBody
 */

/**
 * status "draft" is served only outside production (or with BLOG_PREVIEW=1). "approved" needs the
 * owner's approval and a clean critic result recorded on the post (tests/blog.test.js). linkOwner (default
 * false) allows live links to namesilo.com, saw.com and catch.club pages; the gates keep it on 25-35% of
 * approved posts, each also linking 2 or more neutral authorities.
 * @typedef {{
 *   slug: string,
 *   title: string,
 *   description: string,
 *   archetype: "build_story" | "playbook_postmortem" | "explainer_guide" | "opinion_thesis" | "transparent_change",
 *   primaryChannel: "seo_aeo" | "social_hn" | "product_lifecycle",
 *   datePublished: string,
 *   status: "draft" | "approved",
 *   linkOwner?: boolean,
 *   critic: null | { date: string, passes: number, result: string },
 *   approval: null | { by: string, date: string },
 *   evidence: EvidencePack,
 *   build: () => BlogBody,
 * }} BlogPost
 */

module.exports = {};
