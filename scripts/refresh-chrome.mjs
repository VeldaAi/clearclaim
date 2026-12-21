import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/load.mjs";
import { OG_IMAGE, footerHtml, headerHtml, prefixFor } from "./lib/html.mjs";

function collectHtml(dir, prefix = "") {
  const abs = path.join(ROOT, dir);
  const pages = [];
  if (!fs.existsSync(abs)) return pages;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) pages.push(...collectHtml(path.join(dir, entry.name), rel));
    else if (entry.name.endsWith(".html")) pages.push(rel);
  }
  return pages.sort();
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
  const canonicalPath = `/${rel}`;
  const base = prefixFor(canonicalPath);
  html = html.replace(/<header class="site-header">[\s\S]*?<\/header>/, headerHtml(base, canonicalPath));
  html = html.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footerHtml(base));
  html = ensureSeo(html);
  const navScript = `<script src="${base}/js/nav.js" defer></script>`;
  if (!html.includes("/js/nav.js") && !html.includes("./js/nav.js") && !html.includes("../js/nav.js")) {
    html = html.replace("</body>", `  ${navScript}\n</body>`);
  } else {
    html = html.replace(/<script src="[^"]*js\/nav\.js"[^>]*><\/script>/, navScript);
  }
  fs.writeFileSync(file, html);
}

export function refreshChrome() {
  const pages = collectHtml("site");
  for (const page of pages) refresh(page);
  return pages.length;
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirect) {
  const count = refreshChrome();
  console.log(`Refreshed chrome on ${count} existing pages.`);
}
