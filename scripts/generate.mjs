import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson } from "./lib/load.mjs";
import { SITE_BASE } from "./lib/site.mjs";
import {
  breadcrumbHtml,
  breadcrumbJsonLd,
  escapeHtml,
  itemListJsonLd,
  pageShell,
} from "./lib/html.mjs";
import { generateLegalPages } from "./legal.mjs";
import {
  featuredBadge,
  formatAutoRenew,
  formatCoverage,
  formatExclusivity,
  formatList,
  formatLocation,
  formatMetric,
  formatNoticeDays,
  formatText,
  introMailto,
  label,
  metricBadge,
  NOT_DISCLOSED,
  pricingSummary,
  sampleBadge,
  verifiedBadge,
} from "../site/js/common.js";

const LASTMOD = "2026-12-21";

function writeSite(rel, contents) {
  const abs = path.join(ROOT, "site", rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, contents);
}

function vendorHref(slug) {
  return `vendors/${slug}.html`;
}

function vendorMatchesEmr(vendor, emr) {
  return (vendor.emrs ?? []).includes(emr);
}

function vendorMatchesLevel(vendor, level) {
  return (vendor.levels_of_care ?? []).includes(level);
}

function vendorMatchesState(vendor, state) {
  if (vendor.headquarters_state === state) return true;
  if (vendor.nationwide === true) return true;
  return (vendor.states ?? []).includes(state);
}

function applyVendorCounts(count) {
  const files = [
    path.join(ROOT, "site/index.html"),
    path.join(ROOT, "site/methodology.html"),
    path.join(ROOT, "newsletter/welcome.md"),
  ];
  const pattern = /lists \d+ real behavioral health billing companies/g;
  const replacement = `lists ${count} real behavioral health billing companies`;
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    const current = fs.readFileSync(file, "utf8");
    const next = current.replace(pattern, replacement);
    if (next !== current) fs.writeFileSync(file, next);
  }
}

function stateSlugMap(landings) {
  return Object.fromEntries((landings.states ?? []).map((item) => [item.state, item.slug]));
}

function stateIndexDescription(landings) {
  const names = (landings.states ?? []).map((item) => item.name);
  if (!names.length) return "Behavioral health billing companies by headquarters state.";
  if (names.length === 1) return `Behavioral health billing companies for ${names[0]}.`;
  return `Behavioral health billing companies for ${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}.`;
}

function featuredVendors(vendors) {
  return vendors.filter((vendor) => vendor.tier === "featured").sort((a, b) => a.name.localeCompare(b.name));
}

function vendorCard(vendor, base) {
  return `<article class="vendor-card">
    <div class="card-top">
      <h2><a href="${base}/${vendorHref(vendor.slug)}">${escapeHtml(vendor.name)}</a></h2>
      <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}${verifiedBadge(vendor)}</div>
    </div>
    <p class="muted">${escapeHtml(formatLocation(vendor))}</p>
    <p class="tagline">${escapeHtml(vendor.tagline)}</p>
    <p>${escapeHtml(vendor.summary)}</p>
    <dl class="meta-grid">
      <div><dt>Levels of care</dt><dd>${escapeHtml(formatList(vendor.levels_of_care, "level_of_care"))}</dd></div>
      <div><dt>Pricing</dt><dd>${escapeHtml(pricingSummary(vendor))}</dd></div>
      <div><dt>EMRs</dt><dd>${escapeHtml(formatList(vendor.emrs, "emr"))}</dd></div>
      <div><dt>Coverage</dt><dd>${escapeHtml(formatCoverage(vendor))}</dd></div>
    </dl>
    <div class="card-actions">
      <a class="button" href="${base}/${vendorHref(vendor.slug)}">View profile</a>
      <a class="button button-ghost" href="${base}/compare.html?vendors=${encodeURIComponent(vendor.slug)}">Add to compare</a>
    </div>
  </article>`;
}

function featuredStrip(vendors, base) {
  const featured = featuredVendors(vendors);
  if (!featured.length) {
    return `<aside class="panel featured-strip">
      <p class="eyebrow">Featured Partners</p>
      <p>No Featured Partner listings are active. Paid placement, when sold, is labeled and never changes match scores. <a href="${base}/for-vendors/index.html">For billing companies</a>.</p>
    </aside>`;
  }
  const cards = featured
    .map(
      (vendor) => `<article class="vendor-card">
        <div class="badge-row">${featuredBadge(vendor)}${verifiedBadge(vendor)}</div>
        <h2><a href="${base}/${vendorHref(vendor.slug)}">${escapeHtml(vendor.name)}</a></h2>
        <p>${escapeHtml(vendor.tagline)}</p>
      </article>`
    )
    .join("");
  return `<aside class="featured-strip">
    <p class="eyebrow">Featured Partners</p>
    <p class="muted">Labeled paid placement. Alphabetical order. Featured status never changes match scores.</p>
    <div class="vendor-list">${cards}</div>
  </aside>`;
}

function pricingDetail(vendor) {
  const summary = pricingSummary(vendor);
  const notes = vendor.pricing?.notes;
  if (!notes) return summary;
  if (summary === NOT_DISCLOSED) return notes;
  if (notes.toLowerCase().includes(summary.toLowerCase())) return notes;
  return `${summary}. ${notes}`;
}

function renderVendorBody(vendor, base, landings) {
  const metrics = Object.entries(vendor.metrics ?? {})
    .map(([key, metric]) => {
      const badge = metricBadge(metric);
      return `<div class="metric">
        <dt>${escapeHtml(label("metric", key))}</dt>
        <dd>${escapeHtml(formatMetric(key, metric?.value))}${badge ? ` ${badge}` : ""}</dd>
      </div>`;
    })
    .join("");
  const reviews =
    (vendor.reviews ?? [])
      .map(
        (review) => `<article class="review">
        <div class="badge-row">${
          review.verified
            ? `<span class="badge badge-verified">Verified · ${escapeHtml(review.verified_by)} · ${escapeHtml(review.verified_date)}</span>`
            : `<span class="badge badge-claimed">Unverified facility review</span>`
        }</div>
        <h3>${escapeHtml(review.title)}</h3>
        <p class="muted">${escapeHtml(review.facility_label)} · ${escapeHtml(label("level_of_care", review.level_of_care))} · ${review.rating}/5 · ${escapeHtml(review.submitted_month)}</p>
        <p>${escapeHtml(review.body)}</p>
      </article>`
      )
      .join("") || "<p>No facility reviews published yet.</p>";
  const flags =
    (vendor.contract?.red_flags ?? []).map((flag) => `<li>${escapeHtml(flag)}</li>`).join("") ||
    "<li>No red flags recorded on this profile.</li>";
  const sources =
    Array.isArray(vendor.source_urls) && vendor.source_urls.length
      ? `<ul class="source-list">${vendor.source_urls
          .map((url, index) => {
            const labelText = index === 0 ? `${vendor.name} official website` : `${vendor.name} source page ${index + 1}`;
            return `<li><a href="${escapeHtml(url)}" rel="noopener noreferrer">${escapeHtml(labelText)}</a> <span class="muted">${escapeHtml(url)}</span></li>`;
          })
          .join("")}</ul>`
      : `<p>${NOT_DISCLOSED}</p>`;
  const emrLinks = (vendor.emrs ?? [])
    .filter((emr) => ["kipu", "alleva", "sunwave", "bestnotes", "lightning_step"].includes(emr))
    .map((emr) => {
      const slug = emr === "lightning_step" ? "lightning-step" : emr;
      return `<a href="${base}/emr/${slug}.html">${escapeHtml(label("emr", emr))}</a>`;
    })
    .join(", ");
  const levelLinks = (vendor.levels_of_care ?? [])
    .filter((level) => level !== "adolescent")
    .map((level) => {
      const slug = level === "dual_diagnosis" ? "dual-diagnosis" : level;
      return `<a href="${base}/levels/${slug}.html">${escapeHtml(label("level_of_care", level))}</a>`;
    })
    .join(", ");
  const stateSlug = stateSlugMap(landings)[vendor.headquarters_state];

  return `${breadcrumbHtml(base, [
    { label: "Directory", href: "index.html" },
    { label: vendor.name, href: vendorHref(vendor.slug) },
  ])}
    <p class="eyebrow">${escapeHtml(formatLocation(vendor))}</p>
    <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}${verifiedBadge(vendor)}</div>
    <h1>${escapeHtml(vendor.name)}</h1>
    <p class="lede">${escapeHtml(vendor.tagline)}</p>
    <p>${escapeHtml(vendor.summary)}</p>
    <p><a class="button" href="${introMailto(vendor.name)}">Request Intro</a>
       <a class="button button-ghost" href="${base}/compare.html?vendors=${encodeURIComponent(vendor.slug)}">Compare</a>
       <a class="button button-ghost" href="${escapeHtml(vendor.website)}" rel="noopener noreferrer">Vendor website</a>
       <a class="button button-ghost" href="${base}/for-vendors/index.html?vendor=${encodeURIComponent(vendor.slug)}">Claim this listing</a></p>
    <p class="warning">Request Intro opens email to jason@velda.ai. Do not include patient names, dates of birth, member IDs, or clinical details.</p>
    <p>Is this your company? <a href="${base}/for-vendors/index.html?vendor=${encodeURIComponent(vendor.slug)}">Claim or update this listing</a>.</p>

    <section>
      <h2>Fit snapshot</h2>
      <dl class="meta-grid">
        <div><dt>Founded</dt><dd>${vendor.founded_year == null ? NOT_DISCLOSED : escapeHtml(String(vendor.founded_year))}</dd></div>
        <div><dt>Headquarters</dt><dd>${escapeHtml(formatLocation(vendor))}</dd></div>
        <div><dt>Levels of care</dt><dd>${escapeHtml(formatList(vendor.levels_of_care, "level_of_care"))}</dd></div>
        <div><dt>Services</dt><dd>${escapeHtml(formatList(vendor.services, "service"))}</dd></div>
        <div><dt>EMRs</dt><dd>${escapeHtml(formatList(vendor.emrs, "emr"))}</dd></div>
        <div><dt>States</dt><dd>${escapeHtml(formatCoverage(vendor))}</dd></div>
        <div><dt>Pricing</dt><dd>${escapeHtml(pricingDetail(vendor))}</dd></div>
        <div><dt>Facility sizes</dt><dd>${escapeHtml(formatList(vendor.facility_sizes))}</dd></div>
      </dl>
      <p>${emrLinks ? `EMR pages: ${emrLinks}. ` : ""}${levelLinks ? `Level-of-care pages: ${levelLinks}. ` : ""}${
        stateSlug ? `<a href="${base}/states/${stateSlug}.html">Headquarters state page</a>.` : ""
      }</p>
    </section>

    <section>
      <h2>Performance metrics</h2>
      <p>Every published metric is labeled Verified or Vendor-Claimed. Figures that are not on the vendor website are marked ${NOT_DISCLOSED} until vendor-verified.</p>
      <dl class="metric-list">${metrics}</dl>
    </section>

    <section>
      <h2>Contract red-flag summary</h2>
      <dl class="meta-grid">
        <div><dt>Termination notice</dt><dd>${escapeHtml(formatNoticeDays(vendor.contract?.termination_notice_days))}</dd></div>
        <div><dt>Auto-renew <span class="term-help">(contract continues unless you cancel)</span></dt><dd>${escapeHtml(formatAutoRenew(vendor.contract))}</dd></div>
        <div><dt>Tail fees <span class="term-help">(charges that can continue after you leave)</span></dt><dd>${escapeHtml(formatText(vendor.contract?.tail_fees))}</dd></div>
        <div><dt>Data ownership</dt><dd>${escapeHtml(formatText(vendor.contract?.data_ownership))}</dd></div>
        <div><dt>Export format</dt><dd>${escapeHtml(formatText(vendor.contract?.data_export_format))}</dd></div>
        <div><dt>Exclusivity</dt><dd>${escapeHtml(formatExclusivity(vendor.contract?.exclusivity))}</dd></div>
      </dl>
      <ul class="flag-list">${flags}</ul>
    </section>

    <section>
      <h2>Sources</h2>
      <p>Profile facts are taken from the vendor’s public website. Metrics and pricing that the vendor does not publish stay marked ${NOT_DISCLOSED}.</p>
      ${sources}
    </section>

    <section>
      <h2>Facility reviews</h2>
      <p>Verified reviews are confirmed privately by email. Public forms never ask for a reviewer’s private email or phone number.</p>
      ${reviews}
    </section>`;
}

function vendorJsonLd(vendor) {
  const org = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: vendor.name,
    url: vendor.website,
    description: vendor.summary,
  };
  if (vendor.headquarters_city || vendor.headquarters_state) {
    org.address = {
      "@type": "PostalAddress",
      addressLocality: vendor.headquarters_city || undefined,
      addressRegion: vendor.headquarters_state || undefined,
      addressCountry: "US",
    };
  }
  return org;
}

function generateVendorPages(vendors, landings) {
  const pages = [];
  for (const vendor of vendors) {
    const canonicalPath = `/vendors/${vendor.slug}.html`;
    const title = `${vendor.name} · ClearClaim Behavioral Health Billing Directory`;
    const description = `${vendor.name}: ${vendor.tagline}`.slice(0, 158);
    const html = pageShell({
      title,
      description,
      canonicalPath,
      body: renderVendorBody(vendor, "..", landings),
      jsonLd: [
        vendorJsonLd(vendor),
        breadcrumbJsonLd([
          { label: "Directory", item: `${SITE_BASE}/index.html` },
          { label: vendor.name, item: `${SITE_BASE}${canonicalPath}` },
        ]),
      ],
    });
    writeSite(`vendors/${vendor.slug}.html`, html);
    pages.push({ loc: canonicalPath, lastmod: vendor.last_updated || LASTMOD, title });
  }
  return pages;
}

function generateDenialPages(denialData) {
  const pages = [];
  for (const item of denialData.codes) {
    const canonicalPath = `/tools/denial-codes/${item.id}.html`;
    const title = `${item.code} denial code · ClearClaim appeal playbook`;
    const description = `${item.code}: ${item.plain_english}`.slice(0, 158);
    const category = denialData.categories.find((entry) => entry.id === item.category)?.label ?? item.category;
    const body = `${breadcrumbHtml("../..", [
      { label: "Free Tools", href: "tools/index.html" },
      { label: "Denial codes", href: "tools/denial-codes/index.html" },
      { label: item.code, href: `tools/denial-codes/${item.id}.html` },
    ])}
      <p class="eyebrow">${escapeHtml(category)}</p>
      <h1>${escapeHtml(item.code)}</h1>
      <p class="lede">${escapeHtml(item.plain_english)}</p>
      <p class="warning">${escapeHtml(denialData.disclaimer).replace(
        "https://x12.org/codes/claim-adjustment-reason-codes",
        `<a href="${denialData.official_source}" rel="noopener noreferrer">https://x12.org/codes/claim-adjustment-reason-codes</a>`
      )}</p>
      <h2>Behavioral health context</h2>
      <p>${escapeHtml(item.bh_context)}</p>
      <h2>First steps</h2>
      <ol>${item.first_steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
      <h2>Appeal checklist</h2>
      <ol>${item.appeal_checklist.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
      <h2>Prevention</h2>
      <ul>${item.prevention.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ul>
      <p>Official code list: <a href="${denialData.official_source}" rel="noopener noreferrer">X12 Claim Adjustment Reason Codes</a>.</p>
      <p><a href="./index.html">Back to denial-code lookup</a> · <a href="../../index.html?service=denial_management">Billers that list denial management</a></p>`;
    writeSite(
      `tools/denial-codes/${item.id}.html`,
      pageShell({
        title,
        description,
        canonicalPath,
        body,
        jsonLd: [
          breadcrumbJsonLd([
            { label: "Free Tools", item: `${SITE_BASE}/tools/index.html` },
            { label: "Denial codes", item: `${SITE_BASE}/tools/denial-codes/index.html` },
            { label: item.code, item: `${SITE_BASE}${canonicalPath}` },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: `What does ${item.code} mean on a behavioral health remit?`,
                acceptedAnswer: { "@type": "Answer", text: item.plain_english },
              },
              {
                "@type": "Question",
                name: `Why do treatment programs see ${item.code}?`,
                acceptedAnswer: { "@type": "Answer", text: item.bh_context },
              },
            ],
          },
        ],
      })
    );
    pages.push({ loc: canonicalPath, lastmod: LASTMOD, title });
  }
  return pages;
}

function generateHcpcsPages(hcpcs) {
  const pages = [];
  for (const item of hcpcs.codes) {
    const canonicalPath = `/tools/hcpcs-codes/${item.code.toLowerCase()}.html`;
    const title = `${item.code} HCPCS · ClearClaim behavioral health code reference`;
    const description = `${item.code}: ${item.long}`.slice(0, 158);
    const levelLinks = (item.levels ?? [])
      .filter((level) => level !== "adolescent")
      .map((level) => {
        const slug = level === "dual_diagnosis" ? "dual-diagnosis" : level;
        return `<a href="../../levels/${slug}.html">${escapeHtml(label("level_of_care", level))}</a>`;
      })
      .join(", ");
    const body = `${breadcrumbHtml("../..", [
      { label: "Free Tools", href: "tools/index.html" },
      { label: "HCPCS codes", href: "tools/hcpcs-codes/index.html" },
      { label: item.code, href: `tools/hcpcs-codes/${item.code.toLowerCase()}.html` },
    ])}
      <p class="eyebrow">CMS HCPCS Level II</p>
      <h1>${escapeHtml(item.code)}</h1>
      <p class="lede">${escapeHtml(item.long)}</p>
      <p>${escapeHtml(item.bh_note)}</p>
      <dl class="meta-grid">
        <div><dt>CMS short descriptor</dt><dd>${escapeHtml(item.short)}</dd></div>
        <div><dt>Typical unit</dt><dd>${escapeHtml(item.unit)}</dd></div>
        <div><dt>Related levels of care</dt><dd>${levelLinks || NOT_DISCLOSED}</dd></div>
      </dl>
      <p>Source: ${escapeHtml(hcpcs.source.publisher)}, ${escapeHtml(hcpcs.source.file)}, updated ${escapeHtml(
        hcpcs.source.updated
      )}. <a href="${hcpcs.source.url}" rel="noopener noreferrer">CMS HCPCS quarterly update</a>. ${escapeHtml(
        hcpcs.source.license_note
      )}</p>
      <p><a href="./index.html">Open the HCPCS revenue estimator</a> · <a href="../denial-codes/index.html">Denial-code lookup</a></p>`;
    writeSite(
      `tools/hcpcs-codes/${item.code.toLowerCase()}.html`,
      pageShell({
        title,
        description,
        canonicalPath,
        body,
        jsonLd: [
          breadcrumbJsonLd([
            { label: "Free Tools", item: `${SITE_BASE}/tools/index.html` },
            { label: "HCPCS codes", item: `${SITE_BASE}/tools/hcpcs-codes/index.html` },
            { label: item.code, item: `${SITE_BASE}${canonicalPath}` },
          ]),
        ],
      })
    );
    pages.push({ loc: canonicalPath, lastmod: LASTMOD, title });
  }
  return pages;
}

function landingVendorSection(vendors, base) {
  if (!vendors.length) {
    return `<p class="empty">No listed vendors currently match this page. Check the <a href="${base}/index.html">directory</a>.</p>`;
  }
  return `<div class="vendor-list">${vendors
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((vendor) => vendorCard(vendor, base))
    .join("")}</div>`;
}

function generateLandingPages(vendors, landings) {
  const pages = [];

  writeSite(
    "emr/index.html",
    pageShell({
      title: "EMR billing company pages · ClearClaim",
      description: "Find behavioral health billing companies by Kipu, Alleva, Sunwave, BestNotes, and Lightning Step.",
      canonicalPath: "/emr/index.html",
      body: `${breadcrumbHtml("..", [
        { label: "Directory", href: "index.html" },
        { label: "EMR pages", href: "emr/index.html" },
      ])}
        <p class="eyebrow">Programmatic directory</p>
        <h1>Billing companies by treatment-center EMR</h1>
        <p class="lede">Listed EMR support is taken from each company’s public website. Confirm live integration versus manual export on the intro call.</p>
        <ul>${landings.emrs
          .map((item) => `<li><a href="./${item.slug}.html">${escapeHtml(item.name)} billing companies</a></li>`)
          .join("")}</ul>`,
    })
  );
  pages.push({ loc: "/emr/index.html", lastmod: LASTMOD });

  for (const item of landings.emrs) {
    const matched = vendors.filter((vendor) => vendorMatchesEmr(vendor, item.emr));
    if (!matched.length) continue;
    const canonicalPath = `/emr/${item.slug}.html`;
    writeSite(
      `emr/${item.slug}.html`,
      pageShell({
        title: item.title,
        description: item.description,
        canonicalPath,
        body: `${breadcrumbHtml("..", [
          { label: "EMR pages", href: "emr/index.html" },
          { label: item.name, href: `emr/${item.slug}.html` },
        ])}
          ${featuredStrip(matched, "..")}
          <p class="eyebrow">EMR landing page</p>
          <h1>${escapeHtml(item.name)} billing companies</h1>
          <p class="lede">${escapeHtml(item.intro)}</p>
          <p>Listed EMR support is taken from each company’s public website. ${matched.length} ClearClaim listing${
            matched.length === 1 ? "" : "s"
          } currently name ${escapeHtml(item.name)}.</p>
          <h2>Questions to ask about ${escapeHtml(item.name)} billing</h2>
          <ul>${item.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul>
          <p><a class="button" href="../match.html?emr=${encodeURIComponent(item.emr)}">Match billers for ${escapeHtml(
            item.name
          )}</a>
             <a class="button button-ghost" href="../compare.html">Compare vendors</a></p>
          <h2>Matching listings</h2>
          ${landingVendorSection(matched, "..")}`,
        jsonLd: [
          breadcrumbJsonLd([
            { label: "EMR pages", item: `${SITE_BASE}/emr/index.html` },
            { label: item.name, item: `${SITE_BASE}${canonicalPath}` },
          ]),
          itemListJsonLd(
            `${item.name} billing companies`,
            matched.map((vendor) => ({ url: `${SITE_BASE}/vendors/${vendor.slug}.html`, name: vendor.name }))
          ),
        ],
      })
    );
    pages.push({ loc: canonicalPath, lastmod: LASTMOD });
  }

  writeSite(
    "levels/index.html",
    pageShell({
      title: "Level-of-care billing pages · ClearClaim",
      description: "Behavioral health billing companies by detox, residential, PHP, IOP, outpatient, MAT, and dual diagnosis.",
      canonicalPath: "/levels/index.html",
      body: `${breadcrumbHtml("..", [
        { label: "Directory", href: "index.html" },
        { label: "Levels of care", href: "levels/index.html" },
      ])}
        <p class="eyebrow">Programmatic directory</p>
        <h1>Billing companies by level of care</h1>
        <p class="lede">Each page lists vendors whose public profile names that level of care, plus the UR (Utilization Review), VOB (Insurance Verification), and coding issues that level creates.</p>
        <ul>${landings.levels
          .map((item) => `<li><a href="./${item.slug}.html">${escapeHtml(item.name)} billing companies</a></li>`)
          .join("")}</ul>`,
    })
  );
  pages.push({ loc: "/levels/index.html", lastmod: LASTMOD });

  for (const item of landings.levels) {
    const matched = vendors.filter((vendor) => vendorMatchesLevel(vendor, item.level));
    if (!matched.length) continue;
    const canonicalPath = `/levels/${item.slug}.html`;
    const hcpcsLinks = item.hcpcs
      .map((code) => `<a href="../tools/hcpcs-codes/${code.toLowerCase()}.html">${code}</a>`)
      .join(", ");
    const denialLinks = item.denials
      .map((id) => `<a href="../tools/denial-codes/${id}.html">${id.toUpperCase()}</a>`)
      .join(", ");
    writeSite(
      `levels/${item.slug}.html`,
      pageShell({
        title: item.title,
        description: item.description,
        canonicalPath,
        body: `${breadcrumbHtml("..", [
          { label: "Levels of care", href: "levels/index.html" },
          { label: item.name, href: `levels/${item.slug}.html` },
        ])}
          ${featuredStrip(matched, "..")}
          <p class="eyebrow">Level of care</p>
          <h1>${escapeHtml(item.name)} billing companies</h1>
          <p class="lede">${escapeHtml(item.intro)}</p>
          <p>${matched.length} ClearClaim listing${matched.length === 1 ? "" : "s"} currently name ${escapeHtml(
            item.name
          )}.</p>
          <h2>Billing challenges at this level of care</h2>
          <ul>${item.challenges.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
          <p>Related HCPCS codes: ${hcpcsLinks}.</p>
          <p>Related denial-code playbooks: ${denialLinks}.</p>
          <p><a class="button" href="../match.html?level_of_care=${encodeURIComponent(item.level)}">Match billers for ${escapeHtml(
            item.name
          )}</a></p>
          <h2>Matching listings</h2>
          ${landingVendorSection(matched, "..")}`,
        jsonLd: [
          breadcrumbJsonLd([
            { label: "Levels of care", item: `${SITE_BASE}/levels/index.html` },
            { label: item.name, item: `${SITE_BASE}${canonicalPath}` },
          ]),
          itemListJsonLd(
            `${item.name} billing companies`,
            matched.map((vendor) => ({ url: `${SITE_BASE}/vendors/${vendor.slug}.html`, name: vendor.name }))
          ),
        ],
      })
    );
    pages.push({ loc: canonicalPath, lastmod: LASTMOD });
  }

  writeSite(
    "states/index.html",
    pageShell({
      title: "State behavioral health billing pages · ClearClaim",
      description: stateIndexDescription(landings),
      canonicalPath: "/states/index.html",
      body: `${breadcrumbHtml("..", [
        { label: "Directory", href: "index.html" },
        { label: "States", href: "states/index.html" },
      ])}
        <p class="eyebrow">Programmatic directory</p>
        <h1>Behavioral health billing companies by state</h1>
        <p class="lede">These pages start with states where a listed vendor is headquartered. Each page includes nationwide vendors that list the state, plus vendors headquartered there.</p>
        <ul>${landings.states
          .map((item) => `<li><a href="./${item.slug}.html">${escapeHtml(item.name)} behavioral health billing companies</a></li>`)
          .join("")}</ul>`,
    })
  );
  pages.push({ loc: "/states/index.html", lastmod: LASTMOD });

  for (const item of landings.states) {
    const matched = vendors.filter((vendor) => vendorMatchesState(vendor, item.state));
    const canonicalPath = `/states/${item.slug}.html`;
    writeSite(
      `states/${item.slug}.html`,
      pageShell({
        title: item.title,
        description: item.description,
        canonicalPath,
        body: `${breadcrumbHtml("..", [
          { label: "States", href: "states/index.html" },
          { label: item.name, href: `states/${item.slug}.html` },
        ])}
          ${featuredStrip(matched, "..")}
          <p class="eyebrow">${escapeHtml(item.name)}</p>
          <h1>${escapeHtml(item.name)} behavioral health billing companies</h1>
          <p class="lede">${escapeHtml(item.context)}</p>
          <p>${matched.length} listing${matched.length === 1 ? "" : "s"} match this state through headquarters, a listed state, or nationwide coverage.</p>
          <p><a class="button" href="../match.html">Open the match questionnaire</a>
             <a class="button button-ghost" href="../index.html">Filter the directory</a></p>
          <h2>Matching listings</h2>
          ${landingVendorSection(matched, "..")}`,
        jsonLd: [
          breadcrumbJsonLd([
            { label: "States", item: `${SITE_BASE}/states/index.html` },
            { label: item.name, item: `${SITE_BASE}${canonicalPath}` },
          ]),
          itemListJsonLd(
            `${item.name} behavioral health billing companies`,
            matched.map((vendor) => ({ url: `${SITE_BASE}/vendors/${vendor.slug}.html`, name: vendor.name }))
          ),
        ],
      })
    );
    pages.push({ loc: canonicalPath, lastmod: LASTMOD });
  }

  return pages;
}

function writeOgAssets() {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="ClearClaim behavioral health billing directory">
  <rect width="1200" height="630" fill="#f8fafc"/>
  <rect x="0" y="0" width="24" height="630" fill="#0f766e"/>
  <rect x="72" y="72" width="88" height="88" rx="16" fill="#0f766e"/>
  <text x="116" y="132" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="42" fill="#ffffff">Cc</text>
  <text x="180" y="128" font-family="Helvetica, Arial, sans-serif" font-size="54" fill="#0f172a">ClearClaim</text>
  <text x="72" y="250" font-family="Helvetica, Arial, sans-serif" font-size="48" fill="#0f172a">Behavioral health billing directory</text>
  <text x="72" y="320" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#334155">Compare billing partners with confidence.</text>
  <text x="72" y="520" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="#0f766e">clearclaim.velda.ai</text>
</svg>
`;
  writeSite("assets/og-image.svg", svg);
}

export function generateSite(vendors) {
  const denialData = readJson("data/denial-codes.json");
  const hcpcs = readJson("data/hcpcs-bh.json");
  const landings = readJson("data/landings.json");
  applyVendorCounts(vendors.length);
  writeOgAssets();
  generateLegalPages(writeSite);
  const pages = [
    ...generateVendorPages(vendors, landings),
    ...generateDenialPages(denialData),
    ...generateHcpcsPages(hcpcs),
    ...generateLandingPages(vendors, landings),
  ];
  return { pages, denialData, hcpcs, landings };
}

export { LASTMOD, vendorMatchesEmr, vendorMatchesLevel, vendorMatchesState };
