import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/load.mjs";
import { FOOTER_DISCLAIMER, OG_IMAGE } from "./lib/html.mjs";

const PAGES = [
  "index.html",
  "vendor.html",
  "compare.html",
  "match.html",
  "calculator.html",
  "toolkit.html",
  "benchmarks.html",
  "methodology.html",
  "newsletter/index.html",
  "newsletter/welcome.html",
];

function baseFor(rel) {
  return rel.includes("/") ? ".." : ".";
}

function nav(base, current) {
  const items = [
    ["index.html", "Directory"],
    ["match.html", "Match"],
    ["compare.html", "Compare"],
    ["tools/index.html", "Free Tools"],
    ["for-vendors/index.html", "For Billing Companies"],
    ["methodology.html", "Methodology"],
    ["newsletter/index.html", "Newsletter"],
  ];
  return items
    .map(([href, label]) => {
      const isCurrent =
        current === href ||
        (href === "newsletter/index.html" && current.startsWith("newsletter/")) ||
        (current === "calculator.html" && href === "tools/index.html") ||
        (current === "toolkit.html" && href === "tools/index.html");
      return `<a href="${base}/${href}"${isCurrent ? ' aria-current="page"' : ""}>${label}</a>`;
    })
    .join("\n        ");
}

function footer(base) {
  return `<footer class="site-footer">
    <div class="wrap footer-grid">
      <p>${FOOTER_DISCLAIMER}</p>
      <nav class="footer-nav" aria-label="Footer">
        <a href="${base}/index.html">Directory</a>
        <a href="${base}/match.html">Match</a>
        <a href="${base}/compare.html">Compare</a>
        <a href="${base}/tools/index.html">Free Tools</a>
        <a href="${base}/calculator.html">Calculator</a>
        <a href="${base}/toolkit.html">Toolkit</a>
        <a href="${base}/emr/index.html">EMR pages</a>
        <a href="${base}/levels/index.html">Levels of care</a>
        <a href="${base}/states/index.html">States</a>
        <a href="${base}/for-vendors/index.html">For Billing Companies</a>
        <a href="${base}/benchmarks.html">Benchmarks</a>
        <a href="${base}/methodology.html">Methodology</a>
        <a href="${base}/newsletter/index.html">Newsletter</a>
      </nav>
    </div>
  </footer>`;
}

function ensureSeo(html) {
  if (!html.includes('property="og:image"')) {
    html = html.replace(
      /<meta property="og:url" content="[^"]+">/,
      (match) => `${match}
  <meta property="og:image" content="${OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${OG_IMAGE}">`
    );
  }
  return html;
}

function refresh(rel) {
  const file = path.join(ROOT, "site", rel);
  let html = fs.readFileSync(file, "utf8");
  const base = baseFor(rel);
  html = html.replace(/<nav class="nav" aria-label="Primary">[\s\S]*?<\/nav>/, `<nav class="nav" aria-label="Primary">
        ${nav(base, rel)}
      </nav>`);
  html = html.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footer(base));
  html = ensureSeo(html);
  fs.writeFileSync(file, html);
}

for (const page of PAGES) refresh(page);
console.log(`Refreshed chrome on ${PAGES.length} existing pages.`);
