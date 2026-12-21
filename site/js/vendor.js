import {
  escapeHtml,
  featuredBadge,
  formatMetric,
  introMailto,
  label,
  loadJson,
  metricBadge,
  SITE_BASE,
  pricingSummary,
  qs,
  sampleBadge,
  verifiedBadge,
} from "./common.js";

function reviewBadge(review) {
  if (review.verified) {
    return `<span class="badge badge-verified">Verified · ${escapeHtml(review.verified_by)} · ${escapeHtml(review.verified_date)}</span>`;
  }
  return `<span class="badge badge-claimed">Unverified facility review</span>`;
}

function render(vendor) {
  document.title = `${vendor.name} · ClearClaim`;
  const canonical = `${SITE_BASE}/vendor.html?slug=${encodeURIComponent(vendor.slug)}`;
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  const root = document.getElementById("vendor-root");
  const metrics = Object.entries(vendor.metrics)
    .map(([key, metric]) => {
      return `<div class="metric">
        <dt>${escapeHtml(label("metric", key))}</dt>
        <dd>${escapeHtml(formatMetric(key, metric.value))} ${metricBadge(metric)}</dd>
      </div>`;
    })
    .join("");

  const reviews = (vendor.reviews ?? [])
    .map(
      (review) => `<article class="review">
        <div class="badge-row">${reviewBadge(review)}</div>
        <h3>${escapeHtml(review.title)}</h3>
        <p class="muted">${escapeHtml(review.facility_label)} · ${escapeHtml(label("level_of_care", review.level_of_care))} · ${review.rating}/5 · ${escapeHtml(review.submitted_month)}</p>
        <p>${escapeHtml(review.body)}</p>
      </article>`
    )
    .join("") || "<p>No facility reviews published yet.</p>";

  const flags = (vendor.contract.red_flags ?? [])
    .map((flag) => `<li>${escapeHtml(flag)}</li>`)
    .join("") || "<li>No red flags recorded on this profile.</li>";

  root.innerHTML = `
    <p class="eyebrow">${escapeHtml(vendor.headquarters_city)}, ${escapeHtml(vendor.headquarters_state)}</p>
    <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}${verifiedBadge(vendor)}</div>
    <h1>${escapeHtml(vendor.name)}</h1>
    <p class="lede">${escapeHtml(vendor.tagline)}</p>
    <p>${escapeHtml(vendor.summary)}</p>
    <p><a class="button" href="${introMailto(vendor.name)}">Request Intro</a>
       <a class="button button-ghost" href="compare.html?vendors=${encodeURIComponent(vendor.slug)}">Compare</a></p>
    <p class="warning">Request Intro opens email to jason@velda.ai. Do not include patient names, dates of birth, member IDs, or clinical details.</p>

    <section>
      <h2>Fit snapshot</h2>
      <dl class="meta-grid">
        <div><dt>Levels of care</dt><dd>${escapeHtml(vendor.levels_of_care.map((item) => label("level_of_care", item)).join(", "))}</dd></div>
        <div><dt>Services</dt><dd>${escapeHtml(vendor.services.map((item) => label("service", item)).join(", "))}</dd></div>
        <div><dt>EMRs</dt><dd>${escapeHtml(vendor.emrs.map((item) => label("emr", item)).join(", "))}</dd></div>
        <div><dt>States</dt><dd>${vendor.nationwide ? "Nationwide" : escapeHtml(vendor.states.join(", "))}</dd></div>
        <div><dt>Pricing</dt><dd>${escapeHtml(pricingSummary(vendor))}. ${escapeHtml(vendor.pricing.notes)}</dd></div>
        <div><dt>Facility sizes</dt><dd>${escapeHtml(vendor.facility_sizes.join(", "))}</dd></div>
      </dl>
    </section>

    <section>
      <h2>Performance metrics</h2>
      <p>Every metric is labeled Verified or Vendor-Claimed. Verified rows show who checked the figure and when.</p>
      <dl class="metric-list">${metrics}</dl>
    </section>

    <section>
      <h2>Contract red-flag summary</h2>
      <dl class="meta-grid">
        <div><dt>Termination notice</dt><dd>${vendor.contract.termination_notice_days} days</dd></div>
        <div><dt>Auto-renew</dt><dd>${vendor.contract.auto_renew ? `Yes, ${vendor.contract.auto_renew_term_months} months` : "No"}</dd></div>
        <div><dt>Tail fees</dt><dd>${escapeHtml(vendor.contract.tail_fees)}</dd></div>
        <div><dt>Data ownership</dt><dd>${escapeHtml(vendor.contract.data_ownership)}</dd></div>
        <div><dt>Export format</dt><dd>${escapeHtml(vendor.contract.data_export_format)}</dd></div>
        <div><dt>Exclusivity</dt><dd>${vendor.contract.exclusivity ? "Exclusive during term" : "Non-exclusive"}</dd></div>
      </dl>
      <ul class="flag-list">${flags}</ul>
    </section>

    <section>
      <h2>Facility reviews</h2>
      <p>Verified reviews are confirmed privately by email. Public forms never ask for a reviewer’s private email or phone number.</p>
      ${reviews}
    </section>
  `;
}

async function init() {
  const status = document.getElementById("status");
  const slug = qs("slug");
  if (!slug) {
    status.textContent = "Choose a vendor from the directory. This page needs a ?slug= value.";
    status.classList.add("is-error");
    return;
  }
  try {
    const payload = await loadJson("./data/vendors.json");
    const vendor = (payload.vendors ?? []).find((item) => item.slug === slug);
    if (!vendor) {
      status.textContent = `No vendor found for slug “${slug}”.`;
      status.classList.add("is-error");
      return;
    }
    status.hidden = true;
    render(vendor);
  } catch (error) {
    status.textContent = "Could not load vendor data.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
