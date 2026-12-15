"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { machineRobotsTag } = require("../server/machine-robots");

test("machine files are noindexed; pages, llms.txt and robots.txt are not (GSC deep 2026-12-17)", () => {
  for (const p of ["/api/domain-listings.json", "/api/domain-feed.ndjson", "/api/domain-listings.dataset.json", "/api/domains/x/graph.json", "/data/catch-rates.csv", "/guides/what-is-a-domain-backorder.md", "/llms-full.txt"])
    assert.equal(machineRobotsTag(p), "noindex", p);
  for (const p of ["/", "/data", "/guides/what-is-a-domain-backorder", "/blog", "/llms.txt", "/robots.txt", "/sitemap.xml"])
    assert.equal(machineRobotsTag(p), null, p);
});

test("server sets the header before any route handler", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const set = src.indexOf('res.setHeader("X-Robots-Tag", machineRobots)');
  assert.ok(set > 0 && set < src.indexOf("resolveUrlVariant(requestUrl.pathname)"));
});
