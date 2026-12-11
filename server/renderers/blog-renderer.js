// Server-rendered /blog: index, posts and their Markdown copies. Each post page
// opens with the H1 and the direct-answer lead, then the page actions, byline
// and contents, the body, the Sources list, and the disclosure last.
const { DEFAULT_PUBLIC_BASE_URL } = require("../public-url");
const { blankFiller } = require("../blank-cell");
const { SITE_NAME, OPERATOR_NAME, orgId, websiteId } = require("../site-identity");
const { renderPageDocument } = require("./site-layout");
const { BLOG_PATH, listPosts, getPost, blogPostPath, renderPost } = require("../blog/posts");
const { citationNodes, mentionNodes } = require("../schema-mentions");
const { reportFor, reportFile } = require("../reports/manifest");
const { badgeHtml, badgeMarkdown, tagDef, TAG_STYLES } = require("../tags/backorder-service-tags");

const BLOG_INDEX_TITLE = "Expiring domain research";
const BLOG_INDEX_DESCRIPTION =
  "Decision posts on expiring domains: what to do when a name expires, when a backorder makes sense, and the settings that stop an accidental lapse. Every price and day count comes from registry, registrar or ICANN pages.";
const BYLINE = `${SITE_NAME} research`;
/** The closing disclosure, worded for what the post actually contains. */
function disclosureFor(post) {
  const text = JSON.stringify([post.lead, post.blocks]);
  const catchClub = /catch\.club/.test(text);
  const auctions = /NameSilo(?:'s)? expired-domain auction|NameSilo auction|auctions? at NameSilo|At NameSilo[^"]{0,80}auction/.test(text);
  const O = OPERATOR_NAME;
  const services = catchClub && auctions
    ? `${O} also runs the catch.club backorder service and ${O}'s expired-domain auctions, both mentioned in this post.`
    : auctions
      ? `${O} runs the ${O} expired-domain auctions this post mentions, and also runs the catch.club backorder service.`
      : catchClub
        ? `${O} runs the catch.club backorder service this post mentions, and also runs ${O}'s expired-domain auctions.`
        : `${O} also runs the catch.club backorder service and ${O}'s expired-domain auctions, which other posts on this site cover.`;
  const cites = (key) => post.sources.some((source) => source.key === key);
  const ownData = cites("rdapDnsCheck")
    ? " Sample figures come from this site's own RDAP and DNS lookups; the data files are linked in the sources."
    : cites("rdapSample")
    ? " Sample figures come from this site's own RDAP lookups; the data file is linked in the sources."
    : cites("auctionSnapshot")
      ? ` Auction figures come from this site's dated snapshot of ${OPERATOR_NAME}'s expired-domain auction listings, listed in the sources.`
      : "";
  const ruleSources = cites("googleSpamPolicies") ? "the provider's, registry's, ICANN's or Google's own pages" : "the provider's, registry's or ICANN's own pages";
  return `Disclosure: ${SITE_NAME} is run by ${OPERATOR_NAME}. ${services} Registrars and services are not ranked. Every fee, day count and rule comes from ${ruleSources}, with the date we checked it.${ownData}`;
}
// Data files a post links to, served read-only at /blog/data/<name>.
const BLOG_DATA_FILES = {
  "rdap-sample-2026-12-03.json": "rdap-sample-2026-12-03.json",
  "rdap-dns-check-2026-12-04.json": "rdap-dns-check-2026-12-04.json",
  "dropping-domain-catch-rates.json": "dropping-domain-catch-rates.json",
  "dropping-domain-catch-rates.csv": "dropping-domain-catch-rates.csv",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Splits [label](href), **bold**, `code` and {{tag:slug}} row-tag badges out of block text. */
function parseInline(text) {
  const parts = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\{\{tag:([a-z0-9-]+)\}\}/g;
  let last = 0;
  for (const match of String(text).matchAll(pattern)) {
    if (match.index > last) parts.push({ kind: "text", text: text.slice(last, match.index) });
    if (match[1]) parts.push({ kind: "link", text: match[1], href: match[2] });
    else if (match[3]) parts.push({ kind: "bold", text: match[3] });
    else if (match[5]) parts.push({ kind: "tag", text: tagDef(match[5]).label, slug: match[5] });
    else parts.push({ kind: "code", text: match[4] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

/** Block text with markup removed: what a reader (and the gates) read. */
function plainText(text) {
  return parseInline(text)
    .map((part) => part.text)
    .join("");
}

function inlineHtml(text) {
  return parseInline(text)
    .map((part) => {
      if (part.kind === "link") return `<a href="${escapeHtml(part.href)}"${/^https?:\/\//.test(part.href) ? ' rel="noopener"' : ""}>${escapeHtml(part.text)}</a>`;
      if (part.kind === "bold") return `<strong>${escapeHtml(part.text)}</strong>`;
      if (part.kind === "code") return `<code>${escapeHtml(part.text)}</code>`;
      if (part.kind === "tag") return badgeHtml(part.slug);
      return escapeHtml(part.text);
    })
    .join("");
}

function blockHtml(block) {
  switch (block.type) {
    case "p":
      return `<p>${inlineHtml(block.text)}</p>`;
    case "h2":
      return `<h2 id="${escapeHtml(block.id)}">${escapeHtml(block.text)}</h2>`;
    case "h3":
      return `<h3 id="${escapeHtml(block.id)}">${escapeHtml(block.text)}</h3>`;
    case "list": {
      const tag = block.ordered ? "ol" : "ul";
      return `<${tag}>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</${tag}>`;
    }
    case "table":
      return `<div class="blog-table"><table><caption>${inlineHtml(block.caption)}</caption><thead><tr>${block.columns
        .map((column) => `<th scope="col">${escapeHtml(column)}</th>`)
        .join("")}</tr></thead><tbody>${block.rows
        .map((row, index) => {
          // rowTags (computed tag slugs per row) become data-tags on the row.
          const tags = block.rowTags?.[index] || [];
          return `<tr${tags.length ? ` data-tags="${escapeHtml(tags.join(" "))}"` : ""}>${row.map((cell) => `<td>${inlineHtml(blankFiller(cell))}</td>`).join("")}</tr>`;
        })
        .join("")}</tbody></table></div>`;
    case "code":
      return `<figure class="blog-code"><figcaption>${escapeHtml(block.caption)}</figcaption><pre><code class="language-${escapeHtml(block.language)}">${escapeHtml(block.code)}</code></pre></figure>`;
    case "faq":
      return block.items
        .map((item) => `<details open><summary><h3>${escapeHtml(item.question)}</h3></summary><p>${inlineHtml(item.answer)}</p></details>`)
        .join("\n");
    default:
      throw new Error(`Unknown blog block type: ${block.type}`);
  }
}

function tableOfContents(blocks) {
  return blocks.filter((block) => block.type === "h2" || block.type === "h3");
}

const absolute = (baseUrl, href) => (href.startsWith("/") ? `${baseUrl}${href}` : href);

function sourceLabel(source) {
  return `${source.label}, checked ${source.checked}`;
}

/** Every text field a reader sees in the body: the lead and each block. */
function bodyTexts(post) {
  return [
    ...post.lead,
    ...post.blocks.flatMap((block) => {
      if (block.type === "p" || block.type === "h2" || block.type === "h3") return [block.text];
      if (block.type === "list") return block.items;
      if (block.type === "table") return [block.caption, ...block.columns, ...block.rows.flat()];
      if (block.type === "faq") return block.items.flatMap((item) => [item.question, item.answer]);
      if (block.type === "code") return [block.caption];
      return [];
    }),
  ];
}

/** Links the page renders: inline links in the body, then the linked Sources entries. */
function postLinks(post) {
  const inline = bodyTexts(post).flatMap((text) => parseInline(text).filter((part) => part.kind === "link").map((part) => ({ url: part.href, name: part.text })));
  const listed = post.sources.filter((source) => source.linked !== false).map((source) => ({ url: source.url, name: source.label }));
  return [...inline, ...listed];
}

// ---------- Markdown ----------

function inlineMarkdown(text, baseUrl) {
  return String(text)
    .replace(/\]\((\/[^)\s]*)\)/g, (_, href) => `](${baseUrl}${href})`)
    .replace(/\{\{tag:([a-z0-9-]+)\}\}/g, (_, slug) => badgeMarkdown(slug));
}

function mdCell(value) {
  return String(value).replace(/\|/g, "\\|");
}

function blockMarkdown(block, baseUrl) {
  switch (block.type) {
    case "p":
      return inlineMarkdown(block.text, baseUrl);
    case "h2":
      return `## ${block.text}`;
    case "h3":
      return `### ${block.text}`;
    case "list":
      return block.items.map((item, index) => `${block.ordered ? `${index + 1}.` : "-"} ${inlineMarkdown(item, baseUrl)}`).join("\n");
    case "table":
      return [
        `**${inlineMarkdown(block.caption, baseUrl)}**`,
        "",
        `| ${block.columns.map(mdCell).join(" | ")} |`,
        `|${block.columns.map(() => "---").join("|")}|`,
        ...block.rows.map((row) => `| ${row.map((cell) => mdCell(inlineMarkdown(blankFiller(cell), baseUrl))).join(" | ")} |`),
      ].join("\n");
    case "code":
      return `${block.caption}\n\n\`\`\`${block.language}\n${block.code}\n\`\`\``;
    case "faq":
      return block.items.map((item) => `### ${item.question}\n\n${inlineMarkdown(item.answer, baseUrl)}`).join("\n\n");
    default:
      throw new Error(`Unknown blog block type: ${block.type}`);
  }
}

function postToMarkdown(post, baseUrl = DEFAULT_PUBLIC_BASE_URL) {
  return (
    [
      `# ${post.title}`,
      ...post.lead.map((text) => inlineMarkdown(text, baseUrl)),
      [`Canonical: ${baseUrl}${post.path}`, `By: ${BYLINE}`, `Published: ${post.datePublished}`, `Updated: ${post.dateModified}`].join("\n"),
      ...post.blocks.map((block) => blockMarkdown(block, baseUrl)),
      "## Sources",
      post.sources.map((source) => (source.linked === false ? `- ${sourceLabel(source)}` : `- [${sourceLabel(source)}](${absolute(baseUrl, source.url)})`)).join("\n"),
      `> ${disclosureFor(post)}`,
    ].join("\n\n") + "\n"
  );
}

function renderBlogMarkdown(slug, baseUrl = DEFAULT_PUBLIC_BASE_URL, options = {}) {
  const post = getPost(slug, options.includeDrafts);
  return post ? postToMarkdown(post, baseUrl) : null;
}

// ---------- JSON-LD ----------

/**
 * The Dataset node for a post that publishes its own measurements (post.dataset): the JSON and CSV
 * files under /blog/data/, what was measured, when, and the sources the measurements rest on.
 */
function datasetNode(post, url, baseUrl, report = reportFor(post.slug)) {
  const d = post.dataset;
  return {
    "@type": "Dataset",
    "@id": `${url}#dataset`,
    name: d.name,
    description: d.description,
    url,
    creator: { "@id": orgId(baseUrl) },
    publisher: { "@id": orgId(baseUrl) },
    license: d.license,
    isAccessibleForFree: true,
    dateModified: d.dateModified,
    temporalCoverage: d.temporalCoverage,
    variableMeasured: d.variableMeasured,
    measurementTechnique: d.measurementTechnique,
    isBasedOn: d.isBasedOn,
    subjectOf: { "@id": `${url}#article` },
    distribution: [
      ...d.files.map((file) => ({
        "@type": "DataDownload",
        contentUrl: `${baseUrl}${file.path}`,
        encodingFormat: file.format,
        dateModified: d.dateModified,
      })),
      // The post's PDF report (findings, charts and tables from the same data), when committed.
      ...(report ? [{ "@type": "DataDownload", contentUrl: `${baseUrl}${report.path}`, encodingFormat: "application/pdf", dateModified: post.dateModified, name: `${post.title} (PDF report)` }] : []),
    ],
  };
}

function postSchemaNodes(post, baseUrl) {
  const url = `${baseUrl}${post.path}`;
  const faqs = post.blocks.flatMap((block) => (block.type === "faq" ? block.items : []));
  const report = post.status === "approved" ? reportFor(post.slug) : null;
  return [
    {
      "@type": "Article",
      "@id": `${url}#article`,
      headline: post.title,
      description: post.description,
      url,
      image: `${baseUrl}/assets/domain-og-default.png`,
      mainEntityOfPage: { "@type": "WebPage", "@id": url, isPartOf: { "@id": websiteId(baseUrl) } },
      datePublished: post.datePublished,
      dateModified: post.dateModified,
      author: { "@id": orgId(baseUrl) },
      publisher: { "@id": orgId(baseUrl) },
      inLanguage: "en",
      citation: citationNodes(postLinks(post)),
      mentions: mentionNodes(bodyTexts(post).map(plainText).join("\n")),
      ...(post.dataset ? { isBasedOn: { "@id": `${url}#dataset` } } : {}),
      ...(report ? { encoding: { "@type": "MediaObject", encodingFormat: "application/pdf", contentUrl: `${baseUrl}${report.path}`, name: `${post.title} (PDF report)` } } : {}),
    },
    ...(post.dataset ? [datasetNode(post, url, baseUrl, report)] : []),
    ...(faqs.length
      ? [
          {
            "@type": "FAQPage",
            "@id": `${url}#faq`,
            mainEntity: faqs.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: plainText(item.answer) } })),
          },
        ]
      : []),
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${baseUrl}${BLOG_PATH}` },
        { "@type": "ListItem", position: 3, name: post.title, item: url },
      ],
    },
  ];
}

// ---------- HTML ----------

const PAGE_STYLES = `
      .blog-main { max-width: 820px; margin: 0 auto; padding: 24px 20px 48px; font: 16px/1.65 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .blog-main h1 { margin: 0 0 16px; font-size: 2rem; line-height: 1.2; }
      .blog-main a { color: #0044ff; }
      .blog-answer { font-size: 1.08rem; color: #1f2937; }
      .blog-report { font-size: 15px; font-weight: 600; }
      .blog-meta, .blog-crumbs { font-size: 13px; color: #6b7280; }
      .blog-actions { display: flex; gap: 12px; align-items: center; font-size: 13px; }
      .blog-actions button { font: inherit; padding: 4px 10px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; cursor: pointer; }
      .blog-toc { position: sticky; top: 0; background: #f8f7f4; padding: 8px 0; font-size: 14px; border-bottom: 1px solid #e5e7eb; }
      .blog-toc ul { display: flex; flex-wrap: wrap; gap: 4px 16px; list-style: none; padding: 0; margin: 4px 0 0; }
      .blog-main h2 { margin: 32px 0 12px; font-size: 1.35rem; }
      .blog-table { overflow-x: auto; }
      .blog-main table { border-collapse: collapse; width: 100%; background: #fff; font-size: 14px; }
      .blog-main caption { text-align: left; font-weight: 600; padding: 0 0 6px; }
      .blog-main th, .blog-main td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; vertical-align: top; }
      .blog-main th { background: #f3f4f6; }
      .blog-main details summary h3 { display: inline; font-size: 1.05rem; }
      .blog-main details { margin: 12px 0; }
      .blog-code pre { background: #0f172a; color: #e5e7eb; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
      .blog-code figcaption { font-size: 13px; color: #6b7280; }
      .blog-sources { font-size: 14px; }
      .blog-disclosure { font-size: 14px; color: #374151; border-left: 3px solid #d1d5db; margin: 32px 0 0; padding-left: 12px; }
      .blog-list { list-style: none; padding: 0; }
      .blog-list li { margin: 0 0 20px; }${TAG_STYLES}`;

const COPY_PAGE_SCRIPT = `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy-md]");if(!b)return;var u=b.getAttribute("data-copy-md");fetch(u).then(function(r){return r.text()}).then(function(t){return navigator.clipboard.writeText(t)}).then(function(){b.textContent="Copied"},function(){window.location.href=u})});</script>`;

function renderBlogPostPage(slug, baseUrl = DEFAULT_PUBLIC_BASE_URL, options = {}) {
  const post = getPost(slug, options.includeDrafts);
  if (!post) return null;
  const canonical = `${baseUrl}${post.path}`;
  const md = `${post.path}.md`;
  const report = post.status === "approved" ? reportFor(post.slug) : null;
  const reportLabel = report ? `Download the full report (PDF, ${report.pages} pages)` : "";
  // The dataset download line ("Download this table: JSON · CSV") also offers the PDF report.
  const blocks = report
    ? post.blocks.map((block) => (block.type === "p" && /^Download this table:/.test(block.text) ? { ...block, text: `${block.text} · [${reportLabel}](${report.path})` } : block))
    : post.blocks;
  const toc = tableOfContents(post.blocks)
    .map((block) => `<li><a href="#${escapeHtml(block.id)}">${escapeHtml(block.text)}</a></li>`)
    .join("");
  const body = `      <article>
        <h1>${escapeHtml(post.title)}</h1>
        ${post.lead.map((text, index) => `<p class="${index === 0 ? "blog-answer" : ""}">${inlineHtml(text)}</p>`).join("\n        ")}
        ${report ? `<p class="blog-report"><a href="${escapeHtml(report.path)}" type="application/pdf">${escapeHtml(reportLabel)}</a></p>` : ""}
        <p class="blog-crumbs"><a href="/">Home</a> › <a href="${BLOG_PATH}">Blog</a></p>
        <p class="blog-actions"><button type="button" data-copy-md="${escapeHtml(md)}">Copy page</button> <a href="${escapeHtml(md)}" type="text/markdown">View as Markdown</a></p>
        ${COPY_PAGE_SCRIPT}
        <p class="blog-meta">By ${escapeHtml(BYLINE)} · Published <time datetime="${escapeHtml(post.datePublished)}">${escapeHtml(post.datePublished)}</time> · Updated <time datetime="${escapeHtml(post.dateModified)}">${escapeHtml(post.dateModified)}</time></p>
        <nav class="blog-toc" aria-label="Jump to"><strong>Jump to:</strong><ul>${toc}<li><a href="#sources">Sources</a></li></ul></nav>
        ${blocks.map(blockHtml).join("\n        ")}
        <section class="blog-sources">
          <h2 id="sources">Sources</h2>
          <ul>${post.sources.map((source) => `<li>${source.linked === false ? escapeHtml(source.label) : `<a href="${escapeHtml(source.url)}" rel="nofollow noopener">${escapeHtml(source.label)}</a>`}, checked ${escapeHtml(source.checked)}</li>`).join("")}</ul>
        </section>
        <blockquote class="blog-disclosure">${escapeHtml(disclosureFor(post))}</blockquote>
      </article>`;
  return renderPageDocument({
    title: `${post.title} | ${SITE_NAME}`,
    description: post.description,
    canonical,
    robots: post.status === "approved" ? "index,follow" : "noindex,follow",
    ogType: "article",
    baseUrl,
    nodes: postSchemaNodes(post, baseUrl),
    extraHead: `<link rel="alternate" type="text/markdown" href="${escapeHtml(md)}" />`,
    styles: PAGE_STYLES,
    body: `    <main class="blog-main">\n${body}\n    </main>`,
    currentPath: BLOG_PATH,
    bodyClass: "snatch-app blog-page",
  });
}

function renderBlogIndexPage(baseUrl = DEFAULT_PUBLIC_BASE_URL, options = {}) {
  const posts = listPosts(options.includeDrafts).map(renderPost);
  const canonical = `${baseUrl}${BLOG_PATH}`;
  const items = posts
    .map((post) => `<li><a href="${escapeHtml(post.path)}"><strong>${escapeHtml(post.title)}</strong></a><br />${inlineHtml(post.lead[0])}</li>`)
    .join("\n          ");
  const body = `      <h1>${escapeHtml(BLOG_INDEX_TITLE)}</h1>
      <p class="blog-answer">${escapeHtml(BLOG_INDEX_DESCRIPTION)}</p>
      <p class="blog-crumbs"><a href="/">Home</a> › Blog</p>
      ${posts.length ? `<ul class="blog-list">\n          ${items}\n        </ul>` : "<p>No posts are published yet. The <a href=\"/guides\">guides</a> cover expired-domain auctions and backorders.</p>"}`;
  const nodes = [
    {
      "@type": "CollectionPage",
      "@id": `${canonical}#collection`,
      name: BLOG_INDEX_TITLE,
      description: BLOG_INDEX_DESCRIPTION,
      url: canonical,
      isPartOf: { "@id": websiteId(baseUrl) },
      publisher: { "@id": orgId(baseUrl) },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: posts.map((post, index) => ({ "@type": "ListItem", position: index + 1, url: `${baseUrl}${post.path}` })),
      },
    },
  ];
  return renderPageDocument({
    title: `${BLOG_INDEX_TITLE} | ${SITE_NAME}`,
    description: BLOG_INDEX_DESCRIPTION,
    canonical,
    robots: posts.some((post) => post.status === "approved") ? "index,follow" : "noindex,follow",
    ogType: "website",
    baseUrl,
    nodes,
    styles: PAGE_STYLES,
    body: `    <main class="blog-main">\n${body}\n    </main>`,
    currentPath: BLOG_PATH,
    bodyClass: "snatch-app blog-page",
  });
}

/** { type: "index" } | { type: "post", slug } | { type: "markdown", slug } | { type: "data", file } | { type: "report", slug, file } | null */
function resolveBlogRoute(pathname, options = {}) {
  const clean = String(pathname || "").replace(/\/+$/, "");
  // /reports/<slug>.pdf: the committed PDF report of an approved post (never drafts).
  const pdf = clean.match(/^\/reports\/([a-z0-9-]+)\.pdf$/);
  if (pdf) return getPost(pdf[1], false) && reportFor(pdf[1]) ? { type: "report", slug: pdf[1], file: reportFile(pdf[1]) } : null;
  if (clean === BLOG_PATH) return { type: "index" };
  const data = clean.match(/^\/blog\/data\/([a-z0-9.-]+\.(?:json|csv))$/);
  if (data && BLOG_DATA_FILES[data[1]]) return { type: "data", file: BLOG_DATA_FILES[data[1]] };
  const md = clean.match(/^\/blog\/([a-z0-9-]+)\.md$/);
  if (md && getPost(md[1], options.includeDrafts)) return { type: "markdown", slug: md[1] };
  const match = clean.match(/^\/blog\/([a-z0-9-]+)$/);
  if (match && getPost(match[1], options.includeDrafts)) return { type: "post", slug: match[1] };
  return null;
}

module.exports = {
  BYLINE,
  bodyTexts,
  postLinks,
  disclosureFor,
  parseInline,
  plainText,
  postToMarkdown,
  postSchemaNodes,
  renderBlogMarkdown,
  renderBlogPostPage,
  renderBlogIndexPage,
  resolveBlogRoute,
  blogPostPath,
};
