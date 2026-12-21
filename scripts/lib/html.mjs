import { SITE_BASE } from "./site.mjs";

export const FOOTER_DISCLAIMER =
  "ClearClaim is an independent comparison service, not legal, medical, or financial advice. Do not submit patient information.";

export const OG_IMAGE = `${SITE_BASE}/assets/og-image.png`;

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function prefixFor(canonicalPath) {
  const parts = canonicalPath.split("/").filter(Boolean);
  const depth = canonicalPath.endsWith("/") ? parts.length : Math.max(0, parts.length - 1);
  return depth === 0 ? "." : Array.from({ length: depth }, () => "..").join("/");
}

function isCurrent(href, currentPath) {
  if (href === "index.html") return currentPath === "/" || currentPath === "/index.html";
  if (href === "tools/index.html") {
    return (
      currentPath.startsWith("/tools/") ||
      currentPath === "/calculator.html" ||
      currentPath === "/toolkit.html"
    );
  }
  if (href === "for-vendors/index.html") return currentPath.startsWith("/for-vendors/");
  if (href === "faq.html") return currentPath === "/faq.html";
  return currentPath === `/${href}`;
}

export function navHtml(base, currentPath) {
  const items = [
    ["index.html", "Directory"],
    ["compare.html", "Compare"],
    ["match.html", "Match"],
    ["tools/index.html", "Free Tools"],
    ["faq.html", "FAQ"],
  ];
  const links = items
    .map(([href, label]) => {
      const current = isCurrent(href, currentPath);
      return `<a href="${base}/${href}"${current ? ' aria-current="page"' : ""}>${label}</a>`;
    })
    .join("\n        ");
  const vendorCurrent = isCurrent("for-vendors/index.html", currentPath);
  return `${links}
        <a class="nav-cta" href="${base}/for-vendors/index.html"${vendorCurrent ? ' aria-current="page"' : ""}>For Billing Companies</a>`;
}

export function headerHtml(base, currentPath) {
  return `<header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="${base}/index.html">
        <span class="brand-mark" aria-hidden="true">Cc</span>
        <span>
          <strong>ClearClaim</strong>
          <em>Compare billing partners with confidence.</em>
        </span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">Menu</button>
      <nav class="nav" id="primary-nav" aria-label="Primary">
        ${navHtml(base, currentPath)}
      </nav>
    </div>
  </header>`;
}

export function footerHtml(base) {
  return `<footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-brand">
        <strong>ClearClaim</strong>
        <p>${FOOTER_DISCLAIMER}</p>
      </div>
      <div class="footer-cols">
        <nav class="footer-nav" aria-label="Directory">
          <h2>Directory</h2>
          <a href="${base}/index.html">Directory</a>
          <a href="${base}/match.html">Match</a>
          <a href="${base}/compare.html">Compare</a>
          <a href="${base}/emr/index.html">EMR pages</a>
          <a href="${base}/levels/index.html">Levels of care</a>
          <a href="${base}/states/index.html">States</a>
        </nav>
        <nav class="footer-nav" aria-label="Tools">
          <h2>Tools</h2>
          <a href="${base}/tools/index.html">Free Tools</a>
          <a href="${base}/tools/835-analyzer/index.html">835 ERA analyzer</a>
          <a href="${base}/tools/denial-codes/index.html">Denial codes</a>
          <a href="${base}/tools/hcpcs-codes/index.html">HCPCS codes</a>
          <a href="${base}/tools/contract-grader/index.html">Contract grader</a>
          <a href="${base}/tools/rfp-generator/index.html">RFP generator</a>
          <a href="${base}/calculator.html">Calculator</a>
          <a href="${base}/toolkit.html">Toolkit</a>
        </nav>
        <nav class="footer-nav" aria-label="Resources">
          <h2>Resources</h2>
          <a href="${base}/faq.html">FAQ</a>
          <a href="${base}/methodology.html">Methodology</a>
          <a href="${base}/benchmarks.html">Benchmarks</a>
          <a href="${base}/newsletter/index.html">Newsletter</a>
        </nav>
        <nav class="footer-nav" aria-label="Legal">
          <h2>Legal</h2>
          <a href="${base}/privacy.html">Privacy Policy</a>
          <a href="${base}/terms.html">Terms of Service</a>
          <a href="${base}/faq.html">FAQ</a>
          <a href="${base}/methodology.html">Methodology</a>
          <a href="${base}/for-vendors/index.html">For Billing Companies</a>
        </nav>
      </div>
    </div>
  </footer>`;
}

export function seoHead({
  title,
  description,
  canonicalPath,
  base,
  ogType = "website",
  noindex = false,
  jsonLd = [],
  extraHead = "",
}) {
  const canonical = `${SITE_BASE}${canonicalPath}`;
  const robots = noindex ? `\n  <meta name="robots" content="noindex,follow">` : "";
  const ld = jsonLd
    .map((item) => `  <script type="application/ld+json">${JSON.stringify(item)}</script>`)
    .join("\n");
  return `  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">${robots}
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${OG_IMAGE}">
  <link rel="icon" href="${base}/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${base}/css/styles.css">
${ld}${extraHead ? `\n${extraHead}` : ""}`;
}

export function pageShell({
  title,
  description,
  canonicalPath,
  currentPath = canonicalPath,
  body,
  jsonLd = [],
  extraHead = "",
  scripts = "",
  noindex = false,
  mainClass = "wrap prose",
  ogType = "website",
}) {
  const base = prefixFor(canonicalPath);
  return `<!DOCTYPE html>
<html lang="en">
<head>
${seoHead({ title, description, canonicalPath, base, ogType, noindex, jsonLd, extraHead })}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  ${headerHtml(base, currentPath)}
  <main id="main" class="${mainClass}">
    ${body}
  </main>
  ${footerHtml(base)}
  <script src="${base}/js/nav.js" defer></script>
  ${scripts}
</body>
</html>
`;
}

export function breadcrumbHtml(base, crumbs) {
  const items = crumbs
    .map((crumb, index) => {
      if (index === crumbs.length - 1) return `<span>${escapeHtml(crumb.label)}</span>`;
      return `<a href="${crumb.href.startsWith("http") ? crumb.href : `${base}/${crumb.href}`}">${escapeHtml(crumb.label)}</a>`;
    })
    .join(' <span aria-hidden="true">/</span> ');
  return `<nav class="breadcrumbs" aria-label="Breadcrumb">${items}</nav>`;
}

export function breadcrumbJsonLd(crumbs) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      item: crumb.item,
    })),
  };
}

export function itemListJsonLd(name, items) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: item.url,
      name: item.name,
    })),
  };
}
