// Post-win portfolio custody facts for /guides/expired-domains-backorder-guide.
// Every cell carries the source it comes from and the date it was checked on
// the registrar's own page. "Not verified" means no official page we could
// read confirmed the value; it never means the registrar lacks the feature.
// Evidence:
// - citations/tld_hubs/analysis/tldreviews-capabilities-2026-11-30/ (findings.md,
//   raw/) and tld.reviews data/knowledge/claims.json (claims dated 2026-11-30)
// - tld.reviews data/knowledge/registrar-claims.json + registrar-sources.json
//   (GoDaddy, Porkbun bulk, Dynadot bulk: sources retrieved 2026-09-10)
// - citations/tld_hubs/analysis/posthog-urlsnatcher-2026-11-30/ (channel facts)

const NOT_VERIFIED = "Not verified";

// Sources used only by the hub. They are merged into SOURCES in
// guide-content.js so section source lines can cite them by key.
const CUSTODY_SOURCES = {
  namesiloDomainDefender: {
    label: "NameSilo Support: Domain Defender (free; up to 5 security questions; alerts for nearly 15 change types)",
    url: "https://www.namesilo.com/support/v2/articles/account-options/domain-defender",
  },
  namesilo2fa: {
    label: "NameSilo Blog: Securing your domain portfolio with two-factor authentication (app-based only, no SMS option)",
    url: "https://www.namesilo.com/blog/en/privacy-security/securing-your-domain-portfolio-with-two-factor-authentication",
  },
  namesiloNameservers: {
    label: "NameSilo Support: Nameserver manager (up to 13 nameservers, 2 required; multi-domain changes)",
    url: "https://www.namesilo.com/support/v2/articles/domain-manager/nameserver-manager",
  },
  namesiloApi: {
    label: "NameSilo: API reference (HTTPS GET, XML or JSON)",
    url: "https://www.namesilo.com/api-reference",
  },
  namesiloMcp: {
    label: "NameSilo: Official MCP server method list (mcp.json; lists the namesilo.* domain API methods it wraps)",
    url: "https://mcp.namesilo.com/.well-known/mcp.json",
  },
  namesiloParking: {
    label: "NameSilo: Domain parking (no fees; keep 100% of ad revenue with your own Google AdSense account)",
    url: "https://www.namesilo.com/domain_parking.php",
  },
  namesiloDiscountProgram: {
    label: "NameSilo Blog: What is a domain discount program (free, opt-in, Account Funds, $50 minimum top-up)",
    url: "https://www.namesilo.com/blog/en/domain-name-search/what-is-a-domain-discount-program-and-how-does-it-work",
  },
  dynadotAccountLock: {
    label: "Dynadot Help: What is Account Lock? (identity check before unlocking domains or changing account details; relocks after one hour)",
    url: "https://dynadot.com/community/help/question/what-is-account-lock",
  },
  dynadot2fa: {
    label: "Dynadot Help: Two-step verification (SMS, authenticator, security key, backup codes)",
    url: "https://www.dynadot.com/help/question/two-step-verification",
  },
  dynadotApi: {
    label: "Dynadot: RESTful API documentation",
    url: "https://www.dynadot.com/domain/api-document",
  },
  dynadotMcp: {
    label: "Dynadot: MCP server (endpoint https://mcp.dynadot.com/mcp)",
    url: "https://www.dynadot.com/domain/mcp",
  },
  dynadotBackorderAuction: {
    label: "Dynadot Help: Backorder auctions (public, 7-10 days, 47 hours to pay; the domain is placed in the winner's account; updated 8 December 2025)",
    url: "https://www.dynadot.com/help/question/backorder-auction",
  },
  dynadotOverview: {
    label: "Dynadot: Home page (bulk domain management)",
    url: "https://www.dynadot.com/",
  },
  dynadotHelpIndex: {
    label: "Dynadot Help: Domain Market topics (Expired Auctions, Expired Closeout: recently expired domains at fixed prices)",
    url: "https://www.dynadot.com/help/question/place-a-backorder",
  },
  porkbun2fa: {
    label: "Porkbun Knowledge Base: How to enable two-factor authentication (authenticator app)",
    url: "https://kb.porkbun.com/article/19-how-to-enable-two-factor-authentication",
  },
  porkbunSecurityKey: {
    label: "Porkbun Knowledge Base: Secure your account with a physical security key (WebAuthn)",
    url: "https://kb.porkbun.com/article/119-how-to-secure-your-account-with-a-physical-security-key-using-webauthn",
  },
  porkbunApi: {
    label: "Porkbun: API v3 documentation (REST/JSON; nameservers and glue records)",
    url: "https://porkbun.com/api/json/v3/documentation",
  },
  porkbunMcp: {
    label: "Porkbun: Official MCP server (built, hosted and maintained by Porkbun)",
    url: "https://porkbun.com/mcp",
  },
  porkbunFaq: {
    label: "Porkbun: FAQ (bulk domain management)",
    url: "https://porkbun.com/about/porkbun-faq",
  },
  cloudflareRegistrar: {
    label: "Cloudflare Docs: Registrar (at cost, without markup)",
    url: "https://developers.cloudflare.com/registrar/",
  },
  cloudflareRegistrarFaq: {
    label: "Cloudflare Docs: Registrar FAQ (all domains use Cloudflare nameservers)",
    url: "https://developers.cloudflare.com/registrar/faq/",
  },
  cloudflareDomainProtection: {
    label: "Cloudflare Docs: Custom Domain Protection (Enterprise plan)",
    url: "https://developers.cloudflare.com/registrar/custom-domain-protection/",
  },
  cloudflare2fa: {
    label: "Cloudflare Docs: Two-factor authentication (security keys, TOTP apps or email)",
    url: "https://developers.cloudflare.com/fundamentals/user-profiles/2fa/",
  },
  cloudflareRegistrarApi: {
    label: "Cloudflare Docs: Registrar API (beta)",
    url: "https://developers.cloudflare.com/registrar/registrar-api/",
  },
  godaddySecurity: {
    label: "GoDaddy Help: Enable an identity verification method (authenticator app, SMS, passkeys)",
    url: "https://www.godaddy.com/help/enable-an-identity-verification-method-for-your-godaddy-account-42665",
  },
  godaddyApi: {
    label: "GoDaddy Developer portal (public API)",
    url: "https://developer.godaddy.com/",
  },
  dropcatchFaq: {
    label: "DropCatch: FAQ (domains managed at NameBright.com; network of registrars; more than 1,000,000 domains captured; bulk partners)",
    url: "https://www.dropcatch.com/hiw/faq",
  },
};

const ROWS = [
  { key: "changeCheck", label: "Extra check before domain changes", caption: "A second gate after login, before unlocks or nameserver and contact changes" },
  { key: "totp", label: "Authenticator-app (TOTP) 2FA", caption: "Time-based codes from an app" },
  { key: "sms", label: "SMS as a 2FA method", caption: "SMS codes can be intercepted by SIM swapping" },
  { key: "securityKey", label: "Security key or passkey sign-in", caption: "WebAuthn hardware keys or passkeys" },
  { key: "bulk", label: "Bulk (multi-domain) management", caption: "Change many domains at once" },
  { key: "nameservers", label: "Custom nameservers", caption: "Use your own DNS; maximum per domain" },
  { key: "api", label: "Public API", caption: "Register, renew and manage by code" },
  { key: "mcp", label: "Official MCP server", caption: "Lets AI agents manage the account" },
  { key: "parking", label: "Free parking revenue share", caption: "Ads on parked domains" },
  { key: "volume", label: "Volume program", caption: "Pricing or terms for larger portfolios" },
];

const NV = { value: NOT_VERIFIED };
const NOV30 = "2026-11-30";
const SEP10 = "2026-09-10";

// Alphabetical order; no registrar is ranked.
const REGISTRARS = [
  {
    key: "cloudflare",
    name: "Cloudflare",
    cells: {
      changeCheck: { value: "Enterprise only (Custom Domain Protection)", source: "cloudflareDomainProtection", checked: NOV30 },
      totp: { value: "✓", source: "cloudflare2fa", checked: NOV30 },
      sms: { value: "Not listed (security keys, TOTP apps or email)", source: "cloudflare2fa", checked: NOV30 },
      securityKey: { value: "✓", source: "cloudflare2fa", checked: NOV30 },
      bulk: NV,
      nameservers: { value: "✗ Cloudflare nameservers required", source: "cloudflareRegistrarFaq", checked: NOV30 },
      api: { value: "✓ Registrar API (beta)", source: "cloudflareRegistrarApi", checked: NOV30 },
      mcp: NV,
      parking: NV,
      volume: { value: "Sells at registry cost with no markup; no volume program verified", source: "cloudflareRegistrar", checked: NOV30 },
    },
    whoFor: "Owners who already run DNS on Cloudflare and want renewals at registry cost with no markup, signed in with a security key or TOTP app.",
    whoNot: "Investors who point domains at their own or a parking provider's nameservers (Cloudflare requires its own), or who want a self-serve check before domain changes (Custom Domain Protection is Enterprise only).",
  },
  {
    key: "dynadot",
    name: "Dynadot",
    cells: {
      changeCheck: { value: "✓ Account Lock: identity check to unlock domains or change account details; relocks after 1 hour", source: "dynadotAccountLock", checked: NOV30 },
      totp: { value: "✓", source: "dynadot2fa", checked: NOV30 },
      sms: { value: "Offered, alongside authenticator, security key and backup codes", source: "dynadot2fa", checked: NOV30 },
      securityKey: { value: "✓", source: "dynadot2fa", checked: NOV30 },
      bulk: { value: "✓", source: "dynadotOverview", checked: SEP10 },
      nameservers: NV,
      api: { value: "✓ RESTful API (JSON)", source: "dynadotApi", checked: NOV30 },
      mcp: { value: "✓ mcp.dynadot.com", source: "dynadotMcp", checked: NOV30 },
      parking: NV,
      volume: NV,
    },
    whoFor: "Investors who win Dynadot backorders (the name is placed in the winner's Dynadot account) and want it in an account with Account Lock, security-key sign-in and an official MCP server.",
    whoNot: "Nothing in our verified data rules it out; its custom-nameserver limit, parking revenue share and volume terms are not verified, so check them before moving a portfolio.",
    extraSources: ["dynadotBackorderAuction"],
  },
  {
    key: "godaddy",
    name: "GoDaddy",
    cells: {
      changeCheck: NV,
      totp: { value: "✓", source: "godaddySecurity", checked: SEP10 },
      sms: { value: "Offered", source: "godaddySecurity", checked: SEP10 },
      securityKey: { value: "✓ Passkeys", source: "godaddySecurity", checked: SEP10 },
      bulk: NV,
      nameservers: NV,
      api: { value: "✓", source: "godaddyApi", checked: SEP10 },
      mcp: NV,
      parking: NV,
      volume: NV,
    },
    whoFor: "Owners who want to sign in with an authenticator app or a passkey and manage domains through a public API.",
    whoNot: "Not verified: GoDaddy blocks automated checks, so we could not confirm its post-login change protection, nameserver limit, parking terms or volume pricing.",
  },
  {
    key: "namesilo",
    name: "NameSilo",
    cells: {
      changeCheck: {
        value: "✓ Domain Defender: free; up to 5 security questions to complete any domain change; email or text alerts for nearly 15 change types",
        source: "namesiloDomainDefender",
        checked: NOV30,
      },
      totp: { value: "✓ App-based only", source: "namesilo2fa", checked: NOV30 },
      sms: { value: "No SMS option", source: "namesilo2fa", checked: NOV30 },
      securityKey: NV,
      bulk: { value: "✓ Multi-domain nameserver, parking and DNS template changes", source: "namesiloNameservers", checked: NOV30 },
      nameservers: { value: "✓ Up to 13 (2 required)", source: "namesiloNameservers", checked: NOV30 },
      api: { value: "✓ HTTPS GET API (XML or JSON)", source: "namesiloApi", checked: NOV30 },
      mcp: { value: "✓ mcp.namesilo.com", source: "namesiloMcp", checked: NOV30 },
      parking: { value: "Free; 100% of ad revenue (needs your own Google AdSense account)", source: "namesiloParking", checked: NOV30 },
      volume: { value: "Discount Program: free, opt-in, paid from Account Funds, $50 minimum top-up", source: "namesiloDiscountProgram", checked: NOV30 },
    },
    whoFor: "Investors who want a second gate on every domain change after login (Domain Defender), app-only 2FA, up to 13 custom nameservers, free parking that pays 100% of ad revenue to their own AdSense account, and an official MCP server for agent workflows.",
    whoNot: "Anyone who wants to sign in with a hardware security key or passkey (not found on NameSilo's pages) or who wants SMS codes as a 2FA option (NameSilo offers none).",
  },
  {
    key: "porkbun",
    name: "Porkbun",
    cells: {
      changeCheck: NV,
      totp: { value: "✓", source: "porkbun2fa", checked: NOV30 },
      sms: NV,
      securityKey: { value: "✓ WebAuthn security key", source: "porkbunSecurityKey", checked: NOV30 },
      bulk: { value: "✓", source: "porkbunFaq", checked: SEP10 },
      nameservers: { value: "✓ Maximum not verified", source: "porkbunApi", checked: NOV30 },
      api: { value: "✓ REST/JSON API v3", source: "porkbunApi", checked: NOV30 },
      mcp: { value: "✓ mcp.porkbun.com", source: "porkbunMcp", checked: NOV30 },
      parking: NV,
      volume: NV,
    },
    whoFor: "Investors who want security-key sign-in, a REST/JSON API that manages nameservers and glue records, and an official MCP server.",
    whoNot: "Nothing in our verified data rules it out; a post-login change check, its nameserver limit, parking revenue share and volume terms are not verified.",
  },
];

function formatChecked(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${day} ${months[month - 1]} ${year}`;
}

function monthYear(iso) {
  const [year, month] = iso.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]} ${year}`;
}

function custodyMicroTable() {
  return {
    columns: REGISTRARS.map((registrar) => registrar.name),
    rows: ROWS.map((row) => ({
      label: row.label,
      caption: row.caption,
      // Older checks carry their month on the cell itself, so their age is visible where they are read.
      cells: REGISTRARS.map((registrar) => {
        const cell = registrar.cells[row.key] || NV;
        return cell.checked && cell.checked < "2026-11-01" ? `${cell.value} (checked ${monthYear(cell.checked)})` : cell.value;
      }),
    })),
  };
}

// One line per registrar: which sources back its column, and when checked.
function custodySourceNotes() {
  return REGISTRARS.map((registrar) => {
    const byDate = new Map();
    Object.values(registrar.cells).forEach((cell) => {
      if (!cell.source) return;
      const label = CUSTODY_SOURCES[cell.source].label.replace(/ \(.*\)$/, "");
      if (!byDate.has(cell.checked)) byDate.set(cell.checked, new Set());
      byDate.get(cell.checked).add(label);
    });
    const parts = [...byDate.entries()].map(([checked, labels]) => `${[...labels].join("; ")} (checked ${formatChecked(checked)})`);
    return `${registrar.name}: ${parts.join(". ")}.`;
  });
}

function custodySourceKeys() {
  return [...new Set(REGISTRARS.flatMap((registrar) => Object.values(registrar.cells).map((cell) => cell.source).filter(Boolean)))];
}

function registrarCards() {
  return REGISTRARS.map((registrar) => ({
    id: `custody-${registrar.key}`,
    name: registrar.name,
    chips: [
      { label: "Who it's for", text: registrar.whoFor },
      { label: "Who it isn't for", text: registrar.whoNot },
    ],
    sources: [...new Set([...Object.values(registrar.cells).map((cell) => cell.source).filter(Boolean), ...(registrar.extraSources || [])])],
  }));
}

module.exports = {
  NOT_VERIFIED,
  CUSTODY_SOURCES,
  ROWS,
  REGISTRARS,
  custodyMicroTable,
  custodySourceNotes,
  custodySourceKeys,
  registrarCards,
};
