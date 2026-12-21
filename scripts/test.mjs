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
import { analyze835, parse835 } from "../site/js/era-835.js";
import { estimateHcpcsRevenue } from "../site/js/hcpcs-codes.js";
import { gradeContract } from "../site/js/contract-grader.js";
import { FEATURED_CHECKOUT_URL, featuredCheckoutHref } from "../site/js/config.js";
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
  "site/for-vendors/index.html",
  "site/for-vendors/thanks.html",
  "site/tools/index.html",
  "site/tools/denial-codes/index.html",
  "site/tools/hcpcs-codes/index.html",
  "site/tools/contract-grader/index.html",
  "site/tools/rfp-generator/index.html",
  "site/tools/835-analyzer/index.html",
  "site/emr/index.html",
  "site/levels/index.html",
  "site/states/index.html",
  "site/privacy.html",
  "site/terms.html",
  "site/faq.html",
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
  assert.equal(vendors.length, 35);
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
  assert.equal(site.count, 35);
  assert.equal(docs.count, 35);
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
    assert.equal(html.includes('name="viewport"'), true, `${page} missing viewport`);
    assert.equal(html.includes('class="skip-link"'), true, `${page} missing skip link`);
    assert.equal(html.includes("nav-toggle"), true, `${page} missing mobile nav toggle`);
    assert.equal(html.includes("privacy.html"), true, `${page} missing privacy link`);
    assert.equal(html.includes("terms.html"), true, `${page} missing terms link`);
    assert.equal(html.includes("faq.html"), true, `${page} missing FAQ link`);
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
  assert.equal(vendorJs.includes("vendors/"), true);
  const sampleVendorPage = fs.readFileSync(path.join(ROOT, "site/vendors/prrs.html"), "utf8");
  assert.equal(sampleVendorPage.includes("Verified"), true);
  assert.equal(sampleVendorPage.includes("Vendor-Claimed"), true);
  assert.equal(sampleVendorPage.includes("Claim this listing"), true);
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
  assert.equal(index.includes("currently lists 35 real behavioral health billing companies"), true);
  assert.equal(fs.readFileSync(path.join(ROOT, "docs/index.html"), "utf8").includes("currently lists 35 real behavioral health billing companies"), true);
  assert.equal(fs.readFileSync(path.join(ROOT, "docs/methodology.html"), "utf8").includes("lists 35 real behavioral health billing companies"), true);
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
  assert.equal(a.monthly, a.annual / 12);
  assert.ok(a.monthlyCollected > 0);
});

test("835 parser reads the synthetic behavioral health sample", () => {
  const sample = fs.readFileSync(path.join(ROOT, "site/data/sample-bh-835.edi"), "utf8");
  const summary = analyze835(sample);
  assert.equal(summary.ok, true, summary.error);
  assert.equal(summary.billed, 36030);
  assert.equal(summary.paid, 13390);
  assert.equal(summary.paymentAmount, 13390);
  assert.equal(summary.contractualWriteOffs, 5700);
  assert.equal(summary.actionableDenials, 16880);
  assert.equal(summary.actionableDenialCount, 5);
  assert.equal(summary.patientResponsibility, 60);
  assert.equal(summary.claimCount, 10);
  assert.equal(summary.payerScorecard.length, 2);
  assert.equal(summary.payerScorecard[0].payer, "SYNTHETIC COMMERCIAL PLAN");
  assert.equal(summary.payerScorecard[1].payer, "SYNTHETIC MEDICAID MCO");
  const carcKeys = summary.carcBreakdown.map((row) => row.key);
  for (const key of ["CO-16", "CO-29", "CO-45", "CO-50", "CO-197", "PR-1", "PR-2"]) {
    assert.equal(carcKeys.includes(key), true, `missing ${key}`);
  }
  const procedures = new Set(summary.claims.flatMap((claim) => claim.services.map((service) => service.procedure)));
  for (const code of ["H0015", "H0010", "H0018", "90837"]) {
    assert.equal(procedures.has(code), true, `missing procedure ${code}`);
  }
  const newline = analyze835(sample.replaceAll("~", "\n"));
  assert.equal(newline.ok, true);
  assert.equal(newline.billed, 36030);
  assert.equal(newline.paid, 13390);
});

test("835 parser rejects empty and malformed remittances", () => {
  assert.equal(analyze835("").ok, false);
  assert.equal(analyze835("hello world").ok, false);
  assert.equal(parse835("ISA*00*").ok, false);
  assert.equal(analyze835("ST*837*0001~CLM*1*100~").ok, false);
});

test("835 analyzer page stays browser-only and links denial playbooks", () => {
  const html = fs.readFileSync(path.join(ROOT, "site/tools/835-analyzer/index.html"), "utf8");
  assert.equal(html.includes("100% Browser-Only — Zero files or PHI are ever uploaded to any server. Works offline."), true);
  assert.equal(html.includes("Load De-Identified Sample Behavioral Health 835"), true);
  assert.equal(html.includes("../../js/chart.umd.js"), true);
  assert.equal(html.includes("https://clearclaim.velda.ai/tools/835-analyzer/index.html"), true);
  assert.equal(fs.existsSync(path.join(ROOT, "site/js/chart.umd.js")), true);
  assert.equal(fs.existsSync(path.join(ROOT, "docs/js/chart.umd.js")), true);
  assert.equal(fs.existsSync(path.join(ROOT, "docs/data/sample-bh-835.edi")), true);
  const tools = fs.readFileSync(path.join(ROOT, "site/tools/index.html"), "utf8");
  const home = fs.readFileSync(path.join(ROOT, "site/index.html"), "utf8");
  assert.equal(tools.includes("./835-analyzer/index.html"), true);
  assert.equal(home.includes("./tools/835-analyzer/index.html"), true);
  const compare = fs.readFileSync(path.join(ROOT, "site/compare.html"), "utf8");
  assert.equal(compare.includes("Print / Save PDF Comparison Report"), true);
  assert.equal(compare.includes("Download Comparison CSV"), true);
  const calculator = fs.readFileSync(path.join(ROOT, "site/calculator.html"), "utf8");
  assert.equal(calculator.includes("chart.umd.js"), true);
  assert.equal(calculator.includes("Print / Save PDF Audit Report") || fs.readFileSync(path.join(ROOT, "site/js/calculator.js"), "utf8").includes("Print / Save PDF Audit Report"), true);
});

test("generated vendor, tool, and landing pages are static, unique, and crawlable", () => {
  const vendors = readJson("site/data/vendors.json").vendors;
  const titles = new Set();
  const canonicals = new Set();
  for (const vendor of vendors) {
    const file = path.join(ROOT, `docs/vendors/${vendor.slug}.html`);
    assert.equal(fs.existsSync(file), true, `missing ${file}`);
    const html = fs.readFileSync(file, "utf8");
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(title, `${vendor.slug} missing title`);
    assert.equal(canonical, `https://clearclaim.velda.ai/vendors/${vendor.slug}.html`);
    assert.equal(titles.has(title), false, `duplicate title ${title}`);
    titles.add(title);
    canonicals.add(canonical);
    const scripts = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)];
    assert.ok(scripts.length >= 2, `${vendor.slug} missing JSON-LD`);
    for (const script of scripts) JSON.parse(script[1]);
    assert.equal(html.includes("AggregateRating"), false);
    assert.equal(html.includes("Not publicly disclosed") || html.includes(vendor.name), true);
    assert.equal(html.includes(`for-vendors/index.html?vendor=${vendor.slug}`), true);
  }

  for (const page of [
    "docs/for-vendors/index.html",
    "docs/for-vendors/thanks.html",
    "docs/tools/index.html",
    "docs/tools/denial-codes/index.html",
    "docs/tools/hcpcs-codes/index.html",
    "docs/tools/contract-grader/index.html",
    "docs/tools/rfp-generator/index.html",
    "docs/tools/835-analyzer/index.html",
    "docs/emr/kipu.html",
    "docs/levels/detox.html",
    "docs/states/florida.html",
    "docs/states/michigan.html",
    "docs/states/illinois.html",
    "docs/states/georgia.html",
    "docs/states/washington.html",
    "docs/states/minnesota.html",
    "docs/states/colorado.html",
    "docs/states/virginia.html",
    "docs/states/oregon.html",
    "docs/states/new-york.html",
    "docs/vendors/capture-rcm.html",
    "docs/vendors/aspen-ridge-medical.html",
    "docs/vendors/new-york-mental-health-billing-service.html",
    "docs/privacy.html",
    "docs/terms.html",
    "docs/faq.html",
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, page)), true, `missing ${page}`);
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.equal(html.includes("https://clearclaim.velda.ai"), true, `${page} missing custom domain`);
    assert.equal(html.includes(FOOTER), true, `${page} missing footer`);
  }

  const sitemap = fs.readFileSync(path.join(ROOT, "docs/sitemap.xml"), "utf8");
  assert.equal(sitemap.includes("<lastmod>"), true);
  for (const vendor of vendors) {
    assert.equal(sitemap.includes(`/vendors/${vendor.slug}.html`), true);
  }
  for (const loc of [
    "/for-vendors/index.html",
    "/tools/index.html",
    "/tools/denial-codes/index.html",
    "/tools/hcpcs-codes/index.html",
    "/tools/835-analyzer/index.html",
    "/emr/kipu.html",
    "/levels/iop.html",
    "/states/california.html",
    "/states/michigan.html",
    "/states/new-york.html",
    "/privacy.html",
    "/terms.html",
    "/faq.html",
  ]) {
    assert.equal(sitemap.includes(loc), true, `sitemap missing ${loc}`);
  }

  const denial = readJson("data/denial-codes.json");
  assert.ok(denial.codes.length >= 25);
  for (const code of ["co-16", "co-18", "co-29", "co-45", "co-50", "co-97", "co-197", "co-204", "pr-1", "pr-2", "pr-3", "oa-23"]) {
    assert.equal(fs.existsSync(path.join(ROOT, `docs/tools/denial-codes/${code}.html`)), true);
  }
  const denialHtml = fs.readFileSync(path.join(ROOT, "docs/tools/denial-codes/co-16.html"), "utf8");
  assert.equal(denialHtml.includes("https://x12.org/codes/claim-adjustment-reason-codes"), true);
  assert.equal(denialHtml.includes("Claim/service lacks information or has submission/billing error"), false);

  const hcpcs = readJson("data/hcpcs-bh.json");
  assert.equal(hcpcs.source.publisher.includes("Centers for Medicare"), true);
  assert.equal(fs.existsSync(path.join(ROOT, "docs/tools/hcpcs-codes/h0015.html")), true);
  assert.equal(fs.readFileSync(path.join(ROOT, "docs/tools/hcpcs-codes/h0015.html"), "utf8").includes("CMS"), true);

  const llms = fs.readFileSync(path.join(ROOT, "docs/llms.txt"), "utf8");
  assert.equal(llms.includes("/tools/denial-codes/index.html"), true);
  assert.equal(llms.includes("/tools/835-analyzer/index.html"), true);
  assert.equal(llms.includes("/vendors/prrs.html"), true);
  assert.equal(llms.includes("/vendors/aspen-ridge-medical.html"), true);
  assert.equal(llms.includes("/vendors/sawgrass-behavioral-resources.html"), true);
  assert.equal(llms.includes("/privacy.html"), true);
  assert.equal(llms.includes("/terms.html"), true);
  assert.equal(llms.includes("/faq.html"), true);
  assert.equal(fs.existsSync(path.join(ROOT, "docs/assets/og-image.png")), true);
  assert.equal(fs.readFileSync(path.join(ROOT, "docs/CNAME"), "utf8").trim(), "clearclaim.velda.ai");
});

test("privacy, terms, and FAQ pages are generated with required disclosures", () => {
  const privacy = fs.readFileSync(path.join(ROOT, "docs/privacy.html"), "utf8");
  const terms = fs.readFileSync(path.join(ROOT, "docs/terms.html"), "utf8");
  const faq = fs.readFileSync(path.join(ROOT, "docs/faq.html"), "utf8");
  assert.equal(privacy.includes("https://clearclaim.velda.ai/privacy.html"), true);
  assert.equal(privacy.includes("No PHI collected"), true);
  assert.equal(privacy.includes("localStorage"), true);
  assert.equal(privacy.includes("jason@velda.ai"), true);
  assert.equal(privacy.includes("December 20, 2026"), true);
  assert.equal(privacy.includes("Velda AI"), true);
  assert.equal(terms.includes("https://clearclaim.velda.ai/terms.html"), true);
  assert.equal(terms.includes("Featured Partner"), true);
  assert.equal(terms.includes("CMS HCPCS"), true);
  assert.equal(terms.includes("x12.org"), true);
  assert.equal(terms.includes("percentage-of-collections"), true);
  assert.equal(faq.includes("https://clearclaim.velda.ai/faq.html"), true);
  assert.equal(faq.includes("<details"), true);
  assert.equal(faq.includes("<summary>"), true);
  assert.equal(faq.includes('"@type":"FAQPage"'), true);
  const faqLd = faq.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"FAQPage"[\s\S]*?)<\/script>/);
  assert.ok(faqLd, "FAQ page missing FAQPage JSON-LD");
  const parsed = JSON.parse(faqLd[1]);
  assert.equal(parsed.mainEntity.length, 12);
  assert.equal(faq.includes("Is ClearClaim free for treatment centers and clinics?"), true);
  assert.equal(faq.includes("How does the $499/mo Featured Partner listing work?"), true);
});

test("homepage and tools include plain-English guidance and mobile chrome", () => {
  const home = fs.readFileSync(path.join(ROOT, "docs/index.html"), "utf8");
  assert.equal(home.includes("Find a Billing Company"), true);
  assert.equal(home.includes("Try Free Clinic Tools"), true);
  assert.equal(home.includes("How ClearClaim Works in 3 Steps"), true);
  assert.equal(home.includes("VOB (Insurance Verification)"), true);
  assert.equal(home.includes("835 ERA (Payer Remittance File)"), true);
  assert.equal(home.includes('id="directory"'), true);
  for (const page of [
    "docs/tools/index.html",
    "docs/tools/835-analyzer/index.html",
    "docs/tools/denial-codes/index.html",
    "docs/tools/hcpcs-codes/index.html",
    "docs/tools/contract-grader/index.html",
    "docs/tools/rfp-generator/index.html",
    "docs/calculator.html",
  ]) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.equal(html.includes("What this does"), true, `${page} missing quick-start callout`);
    assert.equal(html.includes('class="button"'), true, `${page} missing primary button`);
  }
  assert.equal(fs.existsSync(path.join(ROOT, "docs/js/nav.js")), true);
});

test("featured checkout config falls back to email and tools stay deterministic", () => {
  assert.equal(FEATURED_CHECKOUT_URL, "");
  assert.equal(featuredCheckoutHref().startsWith("mailto:jason@velda.ai?subject=ClearClaim%20Featured%20Partner"), true);
  const revenue = estimateHcpcsRevenue({
    census: 20,
    days: 30,
    rate: 450,
    denialPct: 10,
    collectionPct: 90,
    feePct: 7,
  });
  assert.equal(revenue.monthlyGross, 270000);
  const grade = gradeContract({
    notice: "yes",
    autorenew: "yes",
    tail: "unknown",
    ownership: "no",
    export: "no",
    exclusive: "no",
    gross: "no",
    addons: "no",
    sla: "no",
    increase: "no",
  });
  assert.equal(grade.grade, "B");
  assert.equal(readJson("data/scoring.json").featured_boost, 0);
});
