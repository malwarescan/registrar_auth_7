"use strict";

/**
 * Machine files (JSON/NDJSON feeds and APIs under /api/, data downloads ending .csv/.tsv/.json/.ndjson/.md, and
 * llms-full.txt) stay crawlable and downloadable but carry X-Robots-Tag: noindex so the HTML page holds the search
 * result (GSC deep analysis 2026-12-17). /llms.txt and /robots.txt stay indexable.
 */
const MACHINE_EXT = /\.(csv|tsv|json|ndjson|jsonld|md)$/i;

function machineRobotsTag(pathname) {
  const p = String(pathname || "/");
  if (p === "/llms.txt" || p === "/robots.txt") return null;
  if (p === "/llms-full.txt" || p === "/api" || p.startsWith("/api/") || MACHINE_EXT.test(p)) return "noindex";
  return null;
}

module.exports = { machineRobotsTag };
