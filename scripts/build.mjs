import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, copyDir, loadVendorFiles, rmDirContents, writeJson } from "./lib/load.mjs";
import { validateScoring, validateVendors } from "./validate.mjs";
import { buildBenchmarks } from "./benchmarks.mjs";
import { buildNewsletter } from "./newsletter.mjs";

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
    (page) => `  <url><loc>https://veldaai.github.io/clearclaim/${page}</loc></url>`
  )
  .join("\n")}
</urlset>
`;
  const robots = `User-agent: *
Allow: /

Sitemap: https://veldaai.github.io/clearclaim/sitemap.xml
`;
  const llms = `# ClearClaim

> Independent comparison and matching directory for behavioral health billing companies. Tagline: Compare billing partners with confidence.

ClearClaim helps treatment facility owners and operators compare billing vendors. It is not legal, medical, or financial advice. Do not submit patient information.

## Key pages

- Directory: /index.html
- Match questionnaire: /match.html
- Compare vendors: /compare.html
- Revenue leakage calculator: /calculator.html
- Free toolkit: /toolkit.html
- Benchmarks: /benchmarks.html
- Methodology: /methodology.html
- Newsletter: /newsletter/index.html

## Data

- Vendor JSON: /data/vendors.json
- Public scoring config: /data/scoring.json
- Benchmarks: /data/benchmarks.json

## Rules

- Featured Partner is a paid label and never boosts match scores.
- Sample profiles are illustrative and marked sample: true.
- Benchmarks publish only when a cohort has n >= 5 live verified vendors.
`;

  for (const destRoot of ["site", "docs"]) {
    fs.writeFileSync(path.join(ROOT, destRoot, "sitemap.xml"), sitemap);
    fs.writeFileSync(path.join(ROOT, destRoot, "robots.txt"), robots);
    fs.writeFileSync(path.join(ROOT, destRoot, "llms.txt"), llms);
    fs.writeFileSync(path.join(ROOT, destRoot, ".nojekyll"), "");
  }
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

  rmDirContents("docs");
  copyDir("site", "docs");
  compileVendors();
  copyDataFiles();
  writeDiscoveryFiles();

  const fuseSrc = path.join(ROOT, "site/js/fuse.min.js");
  if (!fs.existsSync(fuseSrc)) {
    console.error("Missing vendored Fuse.js at site/js/fuse.min.js");
    process.exit(1);
  }

  console.log(`Built ${vendors.length} vendors into site/ and docs/.`);
}

main();
