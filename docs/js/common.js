export const SITE_BASE = "https://clearclaim.velda.ai";

export const LABELS = {
  level_of_care: {
    detox: "Detox",
    residential: "Residential",
    php: "PHP",
    iop: "IOP",
    outpatient: "Outpatient",
    mat: "MAT",
    adolescent: "Adolescent",
    dual_diagnosis: "Dual diagnosis",
  },
  service: {
    claims_submission: "Claims submission",
    denial_management: "Denial management",
    payment_posting: "Payment posting",
    credentialing: "Credentialing",
    patient_billing: "Patient billing",
    eligibility: "Eligibility",
    prior_auth: "Prior authorization",
    utilization_review_support: "Utilization review support",
    reporting: "Reporting",
    ehr_integration: "EHR integration",
  },
  emr: {
    kipu: "Kipu",
    sunwave: "Sunwave",
    alleva: "Alleva",
    bestnotes: "BestNotes",
    credible: "Credible",
    netsmart: "Netsmart",
    qualifacts: "Qualifacts",
    lightning_step: "Lightning Step",
    eclinicalworks: "eClinicalWorks",
    other: "Other",
  },
  pricing: {
    percent_of_collections: "Percent of collections",
    flat_monthly: "Flat monthly",
    per_claim: "Per claim",
    hybrid: "Hybrid",
  },
  metric: {
    collection_rate_pct: "Collection rate",
    denial_rate_pct: "Denial rate",
    days_in_ar: "Days in AR",
    first_pass_acceptance_pct: "First-pass acceptance",
  },
};

export async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

export function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function label(group, key) {
  return LABELS[group]?.[key] ?? key;
}

export function formatMetric(key, value) {
  if (key === "days_in_ar") return `${value} days`;
  return `${value}%`;
}

export function featuredBadge(vendor) {
  if (vendor.tier !== "featured") return "";
  return `<span class="badge badge-featured">Featured Partner</span>`;
}

export function sampleBadge(vendor) {
  if (!vendor.sample) return "";
  return `<span class="badge badge-sample">Sample listing</span>`;
}

export function verifiedBadge(vendor) {
  return vendor.verified
    ? `<span class="badge badge-verified">Verified</span>`
    : `<span class="badge badge-claimed">Vendor-Claimed</span>`;
}

export function metricBadge(metric) {
  if (metric.verified) {
    const by = metric.verified_by ? ` · ${escapeHtml(metric.verified_by)}` : "";
    const date = metric.verified_date ? ` · ${escapeHtml(metric.verified_date)}` : "";
    return `<span class="badge badge-verified">Verified${by}${date}</span>`;
  }
  return `<span class="badge badge-claimed">Vendor-Claimed</span>`;
}

export function pricingSummary(vendor) {
  const pricing = vendor.pricing;
  if (pricing.model === "percent_of_collections") {
    return `${pricing.fee_percent_min ?? "?"}%–${pricing.fee_percent_max ?? "?"}% of collections`;
  }
  if (pricing.model === "flat_monthly") {
    return `$${Number(pricing.monthly_flat_usd ?? 0).toLocaleString()} / month`;
  }
  if (pricing.model === "per_claim") {
    return `$${pricing.per_claim_usd ?? "?"} per claim`;
  }
  const bits = [];
  if (pricing.monthly_flat_usd) bits.push(`$${Number(pricing.monthly_flat_usd).toLocaleString()} / month`);
  if (pricing.fee_percent_min != null) bits.push(`${pricing.fee_percent_min}%–${pricing.fee_percent_max}% of collections`);
  return bits.join(" + ") || "Hybrid";
}

export function introMailto(vendorName) {
  const subject = encodeURIComponent(`ClearClaim intro request: ${vendorName}`);
  const body = encodeURIComponent(
    [
      "Hello ClearClaim,",
      "",
      `I would like an introduction to ${vendorName}.`,
      "Facility type / level of care:",
      "State:",
      "Current EMR:",
      "",
      "I understand I must not include patient names, dates of birth, member IDs, clinical notes, or any other patient information.",
    ].join("\n")
  );
  return `mailto:jason@velda.ai?subject=${subject}&body=${body}`;
}

export function setStatus(el, message, isError = false) {
  if (!el) return;
  el.hidden = false;
  el.textContent = message;
  el.classList.toggle("is-error", isError);
}

export function currentNav() {
  const file = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav a").forEach((link) => {
    const href = link.getAttribute("href") || "";
    if (href.endsWith(file) || (file === "" && href.endsWith("index.html"))) {
      link.setAttribute("aria-current", "page");
    }
  });
}

currentNav();
