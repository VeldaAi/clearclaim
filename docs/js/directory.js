import {
  escapeHtml,
  featuredBadge,
  formatCoverage,
  formatList,
  formatLocation,
  label,
  loadJson,
  SITE_BASE,
  pricingSummary,
  sampleBadge,
  verifiedBadge,
} from "./common.js";

const state = {
  vendors: [],
  fuse: null,
  query: "",
  level: "",
  service: "",
  emr: "",
  state: "",
  pricing: "",
  verifiedOnly: false,
};

function uniqueSorted(values) {
  return [...new Set(values.filter((value) => value != null && value !== ""))].sort((a, b) =>
    String(a).localeCompare(String(b))
  );
}

function fillSelect(select, values, group) {
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = group ? label(group, value) : value;
    select.append(option);
  }
}

function matchesFilters(vendor) {
  if (state.level && !(vendor.levels_of_care ?? []).includes(state.level)) return false;
  if (state.service && !(vendor.services ?? []).includes(state.service)) return false;
  if (state.emr && !(vendor.emrs ?? []).includes(state.emr)) return false;
  if (state.state && vendor.nationwide !== true && !(vendor.states ?? []).includes(state.state)) return false;
  if (state.pricing && vendor.pricing?.model !== state.pricing) return false;
  if (state.verifiedOnly && !vendor.verified) return false;
  return true;
}

function render() {
  const list = document.getElementById("vendor-list");
  const count = document.getElementById("result-count");
  let vendors = state.vendors.filter(matchesFilters);

  if (state.query && state.fuse) {
    const hits = new Set(state.fuse.search(state.query).map((hit) => hit.item.slug));
    vendors = vendors.filter((vendor) => hits.has(vendor.slug));
  }

  vendors = [...vendors].sort((a, b) => a.name.localeCompare(b.name));
  count.textContent = `${vendors.length} listing${vendors.length === 1 ? "" : "s"}`;

  if (!vendors.length) {
    list.innerHTML = `<p class="empty">No vendors match those filters. Clear a filter or try a broader search.</p>`;
    return;
  }

  list.innerHTML = vendors
    .map((vendor) => {
      const levels = formatList(vendor.levels_of_care, "level_of_care");
      return `<article class="vendor-card">
        <div class="card-top">
          <h2><a href="vendors/${encodeURIComponent(vendor.slug)}.html">${escapeHtml(vendor.name)}</a></h2>
          <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}${verifiedBadge(vendor)}</div>
        </div>
        <p class="muted">${escapeHtml(formatLocation(vendor))}</p>
        <p class="tagline">${escapeHtml(vendor.tagline)}</p>
        <p>${escapeHtml(vendor.summary)}</p>
        <dl class="meta-grid">
          <div><dt>Levels of care</dt><dd>${escapeHtml(levels)}</dd></div>
          <div><dt>Pricing</dt><dd>${escapeHtml(pricingSummary(vendor))}</dd></div>
          <div><dt>EMRs</dt><dd>${escapeHtml(formatList(vendor.emrs, "emr"))}</dd></div>
          <div><dt>Coverage</dt><dd>${escapeHtml(formatCoverage(vendor))}</dd></div>
        </dl>
        <div class="card-actions">
          <a class="button" href="vendors/${encodeURIComponent(vendor.slug)}.html">View profile</a>
          <a class="button button-ghost" href="compare.html?vendors=${encodeURIComponent(vendor.slug)}">Add to compare</a>
        </div>
      </article>`;
    })
    .join("");
}

function injectJsonLd(vendors) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "ClearClaim behavioral health billing directory",
    itemListElement: vendors.map((vendor, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_BASE}/vendors/${vendor.slug}.html`,
      name: vendor.name,
    })),
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  document.head.append(script);
}

async function init() {
  const status = document.getElementById("status");
  try {
    const payload = await loadJson("./data/vendors.json");
    state.vendors = payload.vendors ?? [];
    if (window.Fuse) {
      state.fuse = new window.Fuse(state.vendors, {
        keys: ["name", "tagline", "summary", "headquarters_city", "headquarters_state", "emrs", "states", "levels_of_care"],
        threshold: 0.35,
      });
    }
    fillSelect(document.getElementById("filter-level"), uniqueSorted(state.vendors.flatMap((v) => v.levels_of_care ?? [])), "level_of_care");
    fillSelect(document.getElementById("filter-service"), uniqueSorted(state.vendors.flatMap((v) => v.services ?? [])), "service");
    fillSelect(document.getElementById("filter-emr"), uniqueSorted(state.vendors.flatMap((v) => v.emrs ?? [])), "emr");
    fillSelect(document.getElementById("filter-state"), uniqueSorted(state.vendors.flatMap((v) => v.states ?? [])));
    fillSelect(document.getElementById("filter-pricing"), uniqueSorted(state.vendors.map((v) => v.pricing?.model)), "pricing");
    const params = new URLSearchParams(window.location.search);
    if (params.get("emr")) {
      state.emr = params.get("emr");
      document.getElementById("filter-emr").value = state.emr;
    }
    if (params.get("level")) {
      state.level = params.get("level");
      document.getElementById("filter-level").value = state.level;
    }
    if (params.get("state")) {
      state.state = params.get("state");
      document.getElementById("filter-state").value = state.state;
    }
    if (params.get("service")) {
      state.service = params.get("service");
      document.getElementById("filter-service").value = state.service;
    }
    injectJsonLd(state.vendors);
    render();
    status.hidden = true;
  } catch (error) {
    status.hidden = false;
    status.textContent = "The directory could not load vendor data. Serve the site over HTTP rather than opening the file directly.";
    status.classList.add("is-error");
    console.error(error);
  }
}

document.getElementById("search")?.addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  render();
});
document.getElementById("filter-level")?.addEventListener("change", (event) => {
  state.level = event.target.value;
  render();
});
document.getElementById("filter-service")?.addEventListener("change", (event) => {
  state.service = event.target.value;
  render();
});
document.getElementById("filter-emr")?.addEventListener("change", (event) => {
  state.emr = event.target.value;
  render();
});
document.getElementById("filter-state")?.addEventListener("change", (event) => {
  state.state = event.target.value;
  render();
});
document.getElementById("filter-pricing")?.addEventListener("change", (event) => {
  state.pricing = event.target.value;
  render();
});
document.getElementById("filter-verified")?.addEventListener("change", (event) => {
  state.verifiedOnly = event.target.checked;
  render();
});

init();
