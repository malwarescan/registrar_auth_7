// JSON-LD citation and mentions for articles (blog posts and guides).
// citation: the external URLs the page actually links. mentions: Organization
// entities (data/blog/entities.json) whose names appear in the visible text.
const fs = require("fs");
const path = require("path");

const { entities: ENTITIES } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "blog", "entities.json"), "utf8"));

/** CreativeWork nodes for the distinct external (http/https) URLs a page links, in first-seen order. */
function citationNodes(links) {
  const seen = new Map();
  for (const { url, name } of links) {
    if (!/^https?:\/\//.test(url) || seen.has(url)) continue;
    seen.set(url, { "@type": "CreativeWork", name, url });
  }
  return [...seen.values()];
}

/** Organization references for every entity named in the text. */
function mentionNodes(text) {
  return ENTITIES.filter((entity) => new RegExp(entity.match).test(text)).map((entity) => {
    if (entity.ref) return { "@id": entity.ref };
    const node = { "@type": "Organization", name: entity.name, url: entity.url };
    if (entity.sameAs) node.sameAs = entity.sameAs;
    if (entity.parent) node.parentOrganization = { "@id": entity.parent };
    return node;
  });
}

module.exports = { ENTITIES, citationNodes, mentionNodes };
