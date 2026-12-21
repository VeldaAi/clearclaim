import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, copyDir, loadVendorFiles, rmDirContents, writeJson } from "./lib/load.mjs";
import { validateScoring, validateVendors } from "./validate.mjs";
import { buildBenchmarks } from "./benchmarks.mjs";
import { buildNewsletter } from "./newsletter.mjs";
import { SITE_BASE, SITE_HOST } from "./lib/site.mjs";
import { generateSite, LASTMOD } from "./generate.mjs";
import { refreshChrome } from "./refresh-chrome.mjs";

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
  for (const file of ["scoring.json", "benchmarks.json", "schema.json", "denial-codes.json", "hcpcs-bh.json", "landings.json"]) {
    const src = path.join(ROOT, "data", file);
    for (const destRoot of ["site/data", "docs/data"]) {
      fs.mkdirSync(path.join(ROOT, destRoot), { recursive: true });
      fs.copyFileSync(src, path.join(ROOT, destRoot, file));
    }
  }
}

function collectHtmlPages(dir, prefix = "") {
  const abs = path.join(ROOT, dir);
  const pages = [];
  if (!fs.existsSync(abs)) return pages;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) pages.push(...collectHtmlPages(path.join(dir, entry.name), rel));
    else if (entry.name.endsWith(".html") && entry.name !== "thanks.html") pages.push(rel);
  }
  return pages.sort();
}

function writeDiscoveryFiles(vendors) {
  const pages = collectHtmlPages("site");
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map((page) => `  <url><loc>${SITE_BASE}/${page}</loc><lastmod>${LASTMOD}</lastmod></url>`)
  .join("\n")}
</urlset>
`;
  const robots = `User-agent: *
Allow: /

Sitemap: ${SITE_BASE}/sitemap.xml
`;
  const vendorLines = vendors
    .map((vendor) => `- ${vendor.name}: ${SITE_BASE}/vendors/${vendor.slug}.html`)
    .join("\n");
  const llms = `# ClearClaim

> Independent comparison and matching directory for behavioral health billing companies. Tagline: Compare billing partners with confidence.

Site: ${SITE_BASE}/

ClearClaim helps treatment facility owners and operators compare billing vendors. It is not legal, medical, or financial advice. Do not submit patient information.

## Key pages

- Directory: ${SITE_BASE}/index.html
- Match questionnaire: ${SITE_BASE}/match.html
- Compare vendors: ${SITE_BASE}/compare.html
- Free tools: ${SITE_BASE}/tools/index.html
- 835 ERA payment-file analyzer: ${SITE_BASE}/tools/835-analyzer/index.html
- Denial code lookup: ${SITE_BASE}/tools/denial-codes/index.html
- HCPCS reference: ${SITE_BASE}/tools/hcpcs-codes/index.html
- Contract grader: ${SITE_BASE}/tools/contract-grader/index.html
- RFP generator: ${SITE_BASE}/tools/rfp-generator/index.html
- Revenue leakage calculator: ${SITE_BASE}/calculator.html
- Free toolkit: ${SITE_BASE}/toolkit.html
- For billing companies: ${SITE_BASE}/for-vendors/index.html
- EMR pages: ${SITE_BASE}/emr/index.html
- Level-of-care pages: ${SITE_BASE}/levels/index.html
- State pages: ${SITE_BASE}/states/index.html
- Benchmarks: ${SITE_BASE}/benchmarks.html
- Methodology: ${SITE_BASE}/methodology.html
- FAQ: ${SITE_BASE}/faq.html
- Privacy Policy: ${SITE_BASE}/privacy.html
- Terms of Service: ${SITE_BASE}/terms.html
- Newsletter: ${SITE_BASE}/newsletter/index.html

## Vendor profiles

${vendorLines}

## Data

- Vendor JSON: ${SITE_BASE}/data/vendors.json
- Denial codes: ${SITE_BASE}/data/denial-codes.json
- HCPCS BH codes: ${SITE_BASE}/data/hcpcs-bh.json
- Public scoring config: ${SITE_BASE}/data/scoring.json
- Benchmarks: ${SITE_BASE}/data/benchmarks.json

## Rules

- Featured Partner is a paid label and never boosts match scores.
- Directory profiles are real behavioral health billing companies sourced from public vendor websites unless marked sample: true.
- Metrics and pricing not published on vendor websites are marked "Not publicly disclosed" until vendor-verified.
- Benchmarks publish only when a cohort has n >= 5 live verified vendors.
- Denial-code notes are original ClearClaim wording. Official X12 text is at https://x12.org/codes/claim-adjustment-reason-codes.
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

function writeOgPng() {
  const pngPath = path.join(ROOT, "site/assets/og-image.png");
  fs.mkdirSync(path.dirname(pngPath), { recursive: true });
  const py = `
import struct, zlib
w, h = 1200, 630
def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
rows = []
for y in range(h):
    row = bytearray([0])
    for x in range(w):
        if x < 24:
            row += bytes([15, 118, 110])
        elif 72 <= x <= 160 and 72 <= y <= 160:
            row += bytes([15, 118, 110])
        else:
            row += bytes([248, 250, 252])
    rows.append(bytes(row))
raw = b''.join(rows)
ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
open(${JSON.stringify(pngPath)}, 'wb').write(png)
`;
  const result = spawnSync("python3", ["-c", py], { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(result.stderr || "Could not write og-image.png");
    process.exit(1);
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
  generateSite(vendors);
  writeOgPng();
  buildNewsletter(path.join(ROOT, "site"));
  refreshChrome();
  copyDataFiles();

  preserveCname();
  rmDirContents("docs");
  copyDir("site", "docs");
  compileVendors();
  copyDataFiles();
  writeDiscoveryFiles(vendors);
  preserveCname();

  const fuseSrc = path.join(ROOT, "site/js/fuse.min.js");
  if (!fs.existsSync(fuseSrc)) {
    console.error("Missing vendored Fuse.js at site/js/fuse.min.js");
    process.exit(1);
  }
  const chartSrc = path.join(ROOT, "site/js/chart.umd.js");
  if (!fs.existsSync(chartSrc)) {
    console.error("Missing vendored Chart.js at site/js/chart.umd.js");
    process.exit(1);
  }
  const sample835 = path.join(ROOT, "site/data/sample-bh-835.edi");
  if (!fs.existsSync(sample835)) {
    console.error("Missing synthetic 835 sample at site/data/sample-bh-835.edi");
    process.exit(1);
  }

  console.log(`Built ${vendors.length} vendors into site/ and docs/.`);
}

main();
