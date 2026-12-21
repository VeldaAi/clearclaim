import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import yaml from "js-yaml";
import { ROOT, loadVendorFiles, readJson } from "./lib/load.mjs";
import { validateScoring, validateVendors } from "./validate.mjs";
import { buildBenchmarks } from "./benchmarks.mjs";
import { rankMatches, scoreVendor } from "../site/js/score.js";
import { estimateLeakage } from "../site/js/calculator.js";
import {
  formatAutoRenew,
  formatLocation,
  formatMetric,
  formatNoticeDays,
  pricingSummary,
} from "../site/js/common.js";

const PAGES = [
  "site/index.html",
  "site/vendor.html",
  "site/compare.html",
  "site/match.html",
  "site/calculator.html",
  "site/toolkit.html",
  "site/benchmarks.html",
  "site/methodology.html",
  "site/newsletter/index.html",
  "site/newsletter/welcome.html",
];

const FOOTER = "ClearClaim is an independent comparison service, not legal, medical, or financial advice. Do not submit patient information.";

function liveVendor(i, level = "residential") {
  return {
    slug: `live-vendor-${i}`,
    name: `Live Vendor ${i}`,
    sample: false,
    verified: true,
    levels_of_care: [level],
    pricing: { fee_percent_min: 5 + i * 0.1 },
    contract: { termination_notice_days: 30 + i, auto_renew: i % 2 === 0 },
  };
}

test("valid vendor profiles pass schema validation", () => {
  const vendors = loadVendorFiles();
  const result = validateVendors(vendors);
  assert.equal(result.ok, true, result.errors.join("\n"));
  assert.equal(validateScoring().ok, true);
  assert.equal(vendors.length, 10);
  assert.ok(vendors.every((entry) => entry.data.sample === false));
  assert.ok(vendors.every((entry) => entry.data.tier === "standard"));
  assert.ok(vendors.every((entry) => entry.data.verified === false));
  assert.ok(vendors.every((entry) => Array.isArray(entry.data.reviews) && entry.data.reviews.length === 0));
  assert.ok(vendors.every((entry) => Array.isArray(entry.data.source_urls) && entry.data.source_urls.length > 0));
});

test("invalid vendor YAML fails schema validation", () => {
  const raw = fs.readFileSync(path.join(ROOT, "scripts/fixtures/invalid-vendor.yml"), "utf8");
  const data = yaml.load(raw, { schema: yaml.JSON_SCHEMA });
  const result = validateVendors([{ file: "invalid-vendor.yml", data }]);
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 3);
});

test("build compiles YAML vendors into JSON for the browser", () => {
  fs.writeFileSync(path.join(ROOT, "docs/CNAME"), "clearclaim.velda.ai\n");
  const build = spawnSync("npm", ["run", "build"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(build.status, 0, build.stdout + build.stderr);
  assert.equal(fs.readFileSync(path.join(ROOT, "docs/CNAME"), "utf8").trim(), "clearclaim.velda.ai");
  const site = readJson("site/data/vendors.json");
  const docs = readJson("docs/data/vendors.json");
  assert.equal(site.count, 10);
  assert.equal(docs.count, 10);
  assert.equal(site.vendors[0].slug, docs.vendors[0].slug);
  assert.ok(site.vendors.every((vendor) => vendor.tier === "standard"));
  assert.ok(site.vendors.every((vendor) => vendor.sample === false));
  assert.equal(typeof site.vendors[0].name, "string");
});

test("match scoring is deterministic and ignores featured placement", () => {
  const vendors = readJson("site/data/vendors.json").vendors;
  const scoring = readJson("data/scoring.json");
  const answers = {
    level_of_care: "residential",
    facility_size: "medium",
    monthly_volume: "200_800",
    payer_mix: ["commercial", "medicaid"],
    billing_model: "percent_of_collections",
    emr: "kipu",
    pain_points: ["denials", "slow_collections"],
  };
  const first = rankMatches(vendors, answers, scoring);
  const second = rankMatches(vendors, answers, scoring);
  assert.deepEqual(first, second);
  assert.ok(first.length >= 3 && first.length <= 5);

  const featured = structuredClone(vendors[0]);
  featured.tier = "featured";
  const standard = structuredClone(featured);
  standard.tier = "standard";
  const featuredScore = scoreVendor(featured, answers, scoring);
  const standardScore = scoreVendor(standard, answers, scoring);
  assert.equal(featuredScore.score, standardScore.score);
  assert.equal(scoring.featured_boost, 0);
});

test("match scoring treats undisclosed fields as neutral and never throws", () => {
  const scoring = readJson("data/scoring.json");
  const answers = {
    level_of_care: "residential",
    facility_size: "medium",
    monthly_volume: "200_800",
    payer_mix: ["commercial", "medicaid"],
    billing_model: "percent_of_collections",
    emr: "kipu",
    pain_points: ["denials", "slow_collections"],
  };
  const undisclosed = {
    slug: "undisclosed-vendor",
    name: "Undisclosed Vendor",
    sample: false,
    tier: "standard",
    levels_of_care: [],
    facility_sizes: [],
    monthly_claim_volume: { min: null, max: null },
    payer_mix_supported: [],
    pricing: { model: null },
    emrs: [],
    pain_points_addressed: [],
  };
  const missingVolume = { ...undisclosed, monthly_claim_volume: null };
  const scored = scoreVendor(undisclosed, answers, scoring);
  const scoredMissing = scoreVendor(missingVolume, answers, scoring);
  assert.equal(scored.score, 50);
  assert.equal(scoredMissing.score, 50);
  assert.deepEqual(scored.reasons, []);
  assert.deepEqual(scored.drawbacks, []);
});

test("benchmarks suppress cohorts until n >= 5 live verified vendors", () => {
  const current = loadVendorFiles().map((entry) => entry.data);
  const suppressed = buildBenchmarks(current, "2026-12-21T00:00:00.000Z");
  assert.equal(suppressed.published, false);
  assert.equal(suppressed.cohorts.length, 0);
  assert.equal(suppressed.status, "unverified");

  const four = [1, 2, 3, 4].map((i) => liveVendor(i));
  const stillHidden = buildBenchmarks(four, "2026-12-21T00:00:00.000Z");
  assert.equal(stillHidden.published, false);
  assert.ok(stillHidden.suppressed.some((row) => row.n === 4));

  const five = [1, 2, 3, 4, 5].map((i) => liveVendor(i));
  const published = buildBenchmarks(five, "2026-12-21T00:00:00.000Z");
  assert.equal(published.published, true);
  assert.equal(published.cohorts[0].n, 5);
  assert.equal(published.cohorts[0].level_of_care, "residential");
});

test("HTML and JS integrity across all pages", () => {
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    const docsHtml = fs.readFileSync(path.join(ROOT, page.replace("site/", "docs/")), "utf8");
    assert.equal(html.includes(FOOTER), true, `${page} missing compliance footer`);
    assert.equal(docsHtml.includes(FOOTER), true, `docs copy of ${page} missing footer`);
    assert.equal(/cdn\.|unpkg\.com|jsdelivr|googleapis\.com/.test(html), false, `${page} has a CDN dependency`);
    assert.equal(html.includes("favicon.svg"), true, `${page} missing favicon`);
    assert.equal(/patient name|date of birth|ssn|member id/i.test(html) && /<input/i.test(html) && /name="patient/i.test(html), false);
  }

  const index = fs.readFileSync(path.join(ROOT, "site/index.html"), "utf8");
  assert.equal(index.includes("./js/fuse.min.js"), true);
  assert.equal(fs.existsSync(path.join(ROOT, "site/js/fuse.min.js")), true);
  assert.equal(fs.readFileSync(path.join(ROOT, "site/js/fuse.min.js"), "utf8").includes("Fuse"), true);

  const directoryJs = fs.readFileSync(path.join(ROOT, "site/js/directory.js"), "utf8");
  const vendorJs = fs.readFileSync(path.join(ROOT, "site/js/vendor.js"), "utf8");
  const commonJs = fs.readFileSync(path.join(ROOT, "site/js/common.js"), "utf8");
  assert.equal(commonJs.includes("Featured Partner"), true);
  assert.equal(directoryJs.includes("featuredBadge"), true);
  assert.equal(vendorJs.includes("Verified"), true);
  assert.equal(vendorJs.includes("Vendor-Claimed"), true);
  assert.equal(fs.existsSync(path.join(ROOT, "site/downloads/clearclaim-scorecard.csv")), true);
  assert.equal(fs.existsSync(path.join(ROOT, "site/feed.xml")), true);
  assert.equal(fs.existsSync(path.join(ROOT, "docs/feed.xml")), true);

  const base = "https://clearclaim.velda.ai";
  for (const file of [
    "site/sitemap.xml",
    "docs/sitemap.xml",
    "site/robots.txt",
    "docs/robots.txt",
    "site/feed.xml",
    "docs/feed.xml",
    "site/llms.txt",
    "docs/llms.txt",
    "site/index.html",
    "docs/index.html",
    "site/newsletter/welcome.html",
    "docs/newsletter/welcome.html",
  ]) {
    const text = fs.readFileSync(path.join(ROOT, file), "utf8");
    assert.equal(text.includes(base), true, `${file} missing custom domain`);
    assert.equal(text.includes("veldaai.github.io/clearclaim"), false, `${file} still uses the github.io base URL`);
  }

  assert.equal(fs.readFileSync(path.join(ROOT, "docs/CNAME"), "utf8").trim(), "clearclaim.velda.ai");
  assert.equal(fs.readFileSync(path.join(ROOT, "site/CNAME"), "utf8").trim(), "clearclaim.velda.ai");
  assert.equal(index.includes(`rel="canonical" href="${base}/index.html"`), true);
  assert.equal(index.includes(`property="og:url" content="${base}/index.html"`), true);
});

test("undisclosed pricing, location, metrics, and contract fields render honestly", () => {
  assert.equal(formatMetric("days_in_ar", null), "Not publicly disclosed");
  assert.equal(formatMetric("collection_rate_pct", null), "Not publicly disclosed");
  assert.equal(formatNoticeDays(null), "Not publicly disclosed");
  assert.equal(formatAutoRenew({ auto_renew: null, auto_renew_term_months: null }), "Not publicly disclosed");
  assert.equal(formatLocation({ headquarters_city: null, headquarters_state: "CA", nationwide: null }), "California");
  assert.equal(formatLocation({ headquarters_city: null, headquarters_state: null, nationwide: true }), "United States");
  assert.equal(formatLocation({ headquarters_city: null, headquarters_state: null, nationwide: null }), "Not publicly disclosed");
  assert.equal(
    pricingSummary({
      pricing: {
        model: null,
        fee_percent_min: null,
        fee_percent_max: null,
        monthly_flat_usd: null,
      },
    }),
    "Not publicly disclosed"
  );
  assert.equal(
    pricingSummary({
      pricing: {
        model: "percent_of_collections",
        fee_percent_min: null,
        fee_percent_max: null,
      },
    }),
    "Percent of collections (rate not publicly disclosed)"
  );
  assert.equal(
    pricingSummary({
      pricing: { model: "flat_monthly", monthly_flat_usd: null },
    }),
    "Flat monthly (amount not publicly disclosed)"
  );
});

test("calculator math stays client-side and deterministic", () => {
  const a = estimateLeakage({ billed: 400000, collectionRate: 88, denialRate: 12, daysInAr: 48 });
  const b = estimateLeakage({ billed: 400000, collectionRate: 88, denialRate: 12, daysInAr: 48 });
  assert.deepEqual(a, b);
  assert.ok(a.annual > 0);
  assert.ok(a.low < a.high);
});
