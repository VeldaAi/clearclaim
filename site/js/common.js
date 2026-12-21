export const SITE_BASE = "https://clearclaim.velda.ai";
export const NOT_DISCLOSED = "Not publicly disclosed";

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
    eligibility: "Eligibility / VOB (Insurance Verification)",
    prior_auth: "Prior authorization",
    utilization_review_support: "UR (Utilization Review) support",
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
  pain_points: {
    denials: "Denial rates",
    slow_collections: "Slow collections",
    credentialing: "Credentialing delays",
    reporting: "Weak reporting",
    staffing: "Billing staff turnover",
    payer_mix_complexity: "Complex payer mix",
    emr_mismatch: "EMR mismatch",
    contract_lock_in: "Contract lock-in",
  },
};

export function vendorProfileHref(slug, base = ".") {
  return `${base}/vendors/${encodeURIComponent(slug)}.html`;
}

export const STATE_NAMES = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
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
  if (key == null || key === "") return NOT_DISCLOSED;
  return LABELS[group]?.[key] ?? key;
}

export function isUndisclosed(value) {
  return value == null || value === "";
}

export function formatList(values, group) {
  if (!Array.isArray(values) || values.length === 0) return NOT_DISCLOSED;
  return values.map((item) => (group ? label(group, item) : item)).join(", ");
}

export function formatLocation(vendor) {
  const city = vendor?.headquarters_city;
  const state = vendor?.headquarters_state;
  if (city && state) return `${city}, ${state}`;
  if (city) return city;
  if (state) return STATE_NAMES[state] ?? state;
  if (vendor?.nationwide === true) return "United States";
  return NOT_DISCLOSED;
}

export function formatCoverage(vendor) {
  if (vendor?.nationwide === true) return "Nationwide";
  if (Array.isArray(vendor?.states) && vendor.states.length) return vendor.states.join(", ");
  return NOT_DISCLOSED;
}

export function formatMetric(key, value) {
  if (value == null || Number.isNaN(Number(value))) return NOT_DISCLOSED;
  if (key === "days_in_ar") return `${value} days`;
  return `${value}%`;
}

export function formatNoticeDays(value) {
  if (value == null) return NOT_DISCLOSED;
  return `${value} days`;
}

export function formatAutoRenew(contract) {
  if (contract?.auto_renew == null) return NOT_DISCLOSED;
  if (!contract.auto_renew) return "No";
  if (contract.auto_renew_term_months == null) return "Yes";
  return `Yes, ${contract.auto_renew_term_months} months`;
}

export function formatExclusivity(value) {
  if (value == null) return NOT_DISCLOSED;
  return value ? "Exclusive during term" : "Non-exclusive";
}

export function formatText(value) {
  if (isUndisclosed(value)) return NOT_DISCLOSED;
  return String(value);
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
  if (metric?.value == null) return "";
  if (metric.verified) {
    const by = metric.verified_by ? ` · ${escapeHtml(metric.verified_by)}` : "";
    const date = metric.verified_date ? ` · ${escapeHtml(metric.verified_date)}` : "";
    return `<span class="badge badge-verified">Verified${by}${date}</span>`;
  }
  return `<span class="badge badge-claimed">Vendor-Claimed</span>`;
}

export function pricingSummary(vendor) {
  const pricing = vendor?.pricing ?? {};
  const model = pricing.model;
  if (model === "percent_of_collections") {
    if (pricing.fee_percent_min == null && pricing.fee_percent_max == null) {
      return "Percent of collections (rate not publicly disclosed)";
    }
    if (pricing.fee_percent_min == null || pricing.fee_percent_max == null) {
      const known = pricing.fee_percent_min ?? pricing.fee_percent_max;
      return `${known}% of collections`;
    }
    return `${pricing.fee_percent_min}%–${pricing.fee_percent_max}% of collections`;
  }
  if (model === "flat_monthly") {
    if (pricing.monthly_flat_usd == null) return "Flat monthly (amount not publicly disclosed)";
    return `$${Number(pricing.monthly_flat_usd).toLocaleString()} / month`;
  }
  if (model === "per_claim") {
    if (pricing.per_claim_usd == null) return "Per claim (amount not publicly disclosed)";
    return `$${pricing.per_claim_usd} per claim`;
  }
  if (model === "hybrid") {
    const bits = [];
    if (pricing.monthly_flat_usd != null) bits.push(`$${Number(pricing.monthly_flat_usd).toLocaleString()} / month`);
    if (pricing.fee_percent_min != null && pricing.fee_percent_max != null) {
      bits.push(`${pricing.fee_percent_min}%–${pricing.fee_percent_max}% of collections`);
    } else if (pricing.fee_percent_min != null || pricing.fee_percent_max != null) {
      bits.push(`${pricing.fee_percent_min ?? pricing.fee_percent_max}% of collections`);
    }
    return bits.join(" + ") || "Hybrid (amounts not publicly disclosed)";
  }
  return NOT_DISCLOSED;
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
  const path = window.location.pathname.replace(/\/$/, "") || "/index.html";
  document.querySelectorAll(".nav a").forEach((link) => {
    const href = link.getAttribute("href") || "";
    const resolved = new URL(href, window.location.href).pathname.replace(/\/$/, "");
    const section = resolved.replace(/\/index\.html$/, "");
    const onSection = resolved === path || path === section || path.startsWith(`${section}/`);
    if (onSection) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  currentNav();
}
