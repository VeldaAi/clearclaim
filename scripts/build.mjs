import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, copyDir, loadVendorFiles, rmDirContents, writeJson } from "./lib/load.mjs";
import { validateScoring, validateVendors } from "./validate.mjs";
import { buildBenchmarks } from "./benchmarks.mjs";
import { buildNewsletter } from "./newsletter.mjs";
import { SITE_BASE, SITE_HOST } from "./lib/site.mjs";

function runValidate() {
  const result = spawnSync(process.execPath, [path.join(ROOT, "scripts/validate.mjs")], {
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function compileVendors() {
  const vendors = loadVendorFiles().map((entry) => entry.data);
  const payload = {
    generated_at: new Date().toISOString(),
    count: vendors.length,
    vendors,
  };
  writeJson("site/data/vendors.json", payload);
  writeJson("docs/data/vendors.json", payload);
  return payload;
}

function copyDataFiles() {
  for (const file of ["scoring.json", "benchmarks.json", "schema.json"]) {
    const src = path.join(ROOT, "data", file);
    for (const destRoot of ["site/data", "docs/data"]) {
      fs.mkdirSync(path.join(ROOT, destRoot), { recursive: true });
      fs.copyFileSync(src, path.join(ROOT, destRoot, file));
    }
  }
}

function writeDiscoveryFiles() {
  const pages = [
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
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (page) => `  <url><loc>${SITE_BASE}/${page}</loc></url>`
  )
  .join("\n")}
</urlset>
`;
  const robots = `User-agent: *
Allow: /

Sitemap: ${SITE_BASE}/sitemap.xml
`;
  const llms = `# ClearClaim

> Independent comparison and matching directory for behavioral health billing companies. Tagline: Compare billing partners with confidence.

Site: ${SITE_BASE}/

ClearClaim helps treatment facility owners and operators compare billing vendors. It is not legal, medical, or financial advice. Do not submit patient information.

## Key pages

- Directory: ${SITE_BASE}/index.html
- Match questionnaire: ${SITE_BASE}/match.html
- Compare vendors: ${SITE_BASE}/compare.html
- Revenue leakage calculator: ${SITE_BASE}/calculator.html
- Free toolkit: ${SITE_BASE}/toolkit.html
- Benchmarks: ${SITE_BASE}/benchmarks.html
- Methodology: ${SITE_BASE}/methodology.html
- Newsletter: ${SITE_BASE}/newsletter/index.html

## Data

- Vendor JSON: ${SITE_BASE}/data/vendors.json
- Public scoring config: ${SITE_BASE}/data/scoring.json
- Benchmarks: ${SITE_BASE}/data/benchmarks.json

## Rules

- Featured Partner is a paid label and never boosts match scores.
- Directory profiles are real behavioral health billing companies sourced from public vendor websites unless marked sample: true.
- Metrics and pricing not published on vendor websites are marked "Not publicly disclosed" until vendor-verified.
- Benchmarks publish only when a cohort has n >= 5 live verified vendors.
`;

  for (const destRoot of ["site", "docs"]) {
    fs.writeFileSync(path.join(ROOT, destRoot, "sitemap.xml"), sitemap);
    fs.writeFileSync(path.join(ROOT, destRoot, "robots.txt"), robots);
    fs.writeFileSync(path.join(ROOT, destRoot, "llms.txt"), llms);
    fs.writeFileSync(path.join(ROOT, destRoot, ".nojekyll"), "");
    fs.writeFileSync(path.join(ROOT, destRoot, "CNAME"), `${SITE_HOST}\n`);
  }
}

function preserveCname() {
  const docsCname = path.join(ROOT, "docs/CNAME");
  if (fs.existsSync(docsCname)) {
    const current = fs.readFileSync(docsCname, "utf8").trim();
    if (current && current !== SITE_HOST) {
      console.warn(`docs/CNAME is ${current}; build will keep ${SITE_HOST} as the configured custom domain.`);
    }
  }
  fs.mkdirSync(path.join(ROOT, "site"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "site/CNAME"), `${SITE_HOST}\n`);
  fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
  fs.writeFileSync(docsCname, `${SITE_HOST}\n`);
}

function main() {
  runValidate();
  const vendors = loadVendorFiles().map((entry) => entry.data);
  const vendorCheck = validateVendors(loadVendorFiles());
  const scoringCheck = validateScoring();
  if (!vendorCheck.ok || !scoringCheck.ok) {
    console.error("Build aborted because validation failed.");
    process.exit(1);
  }

  const benchmarks = buildBenchmarks(vendors);
  writeJson("data/benchmarks.json", benchmarks);

  fs.mkdirSync(path.join(ROOT, "site/data"), { recursive: true });
  compileVendors();
  buildNewsletter(path.join(ROOT, "site"));
  copyDataFiles();

  preserveCname();
  rmDirContents("docs");
  copyDir("site", "docs");
  compileVendors();
  copyDataFiles();
  writeDiscoveryFiles();
  preserveCname();

  const fuseSrc = path.join(ROOT, "site/js/fuse.min.js");
  if (!fs.existsSync(fuseSrc)) {
    console.error("Missing vendored Fuse.js at site/js/fuse.min.js");
    process.exit(1);
  }

  console.log(`Built ${vendors.length} vendors into site/ and docs/.`);
}

main();
