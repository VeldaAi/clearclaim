import {
  escapeHtml,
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
  loadJson,
  metricBadge,
  pricingSummary,
  qs,
  sampleBadge,
  verifiedBadge,
} from "./common.js";

let lastChosen = [];

function parseSlugs() {
  return (qs("vendors") || "")
    .split(",")
    .map((slug) => slug.trim())
    .filter(Boolean)
    .slice(0, 3);
}

function cell(vendor, html) {
  return `<td>${html}</td>`;
}

function comparisonRows() {
  return [
    ["Verification", (vendor) => verifiedBadge(vendor)],
    ["Headquarters", (vendor) => escapeHtml(formatLocation(vendor))],
    ["Pricing", (vendor) => escapeHtml(pricingSummary(vendor))],
    ["Model", (vendor) => escapeHtml(label("pricing", vendor.pricing?.model))],
    ["Levels of care", (vendor) => escapeHtml(formatList(vendor.levels_of_care, "level_of_care"))],
    ["Services", (vendor) => escapeHtml(formatList(vendor.services, "service"))],
    ["EMRs", (vendor) => escapeHtml(formatList(vendor.emrs, "emr"))],
    ["States", (vendor) => escapeHtml(formatCoverage(vendor))],
    ["Collection rate", (vendor) => `${escapeHtml(formatMetric("collection_rate_pct", vendor.metrics?.collection_rate_pct?.value))} ${metricBadge(vendor.metrics?.collection_rate_pct)}`],
    ["Denial rate", (vendor) => `${escapeHtml(formatMetric("denial_rate_pct", vendor.metrics?.denial_rate_pct?.value))} ${metricBadge(vendor.metrics?.denial_rate_pct)}`],
    ["Days in AR", (vendor) => `${escapeHtml(formatMetric("days_in_ar", vendor.metrics?.days_in_ar?.value))} ${metricBadge(vendor.metrics?.days_in_ar)}`],
    ["Termination notice", (vendor) => escapeHtml(formatNoticeDays(vendor.contract?.termination_notice_days))],
    ["Auto-renew (continues unless you cancel)", (vendor) => escapeHtml(formatAutoRenew(vendor.contract))],
    ["Tail fees (may continue after you leave)", (vendor) => escapeHtml(formatText(vendor.contract?.tail_fees))],
    ["Data ownership", (vendor) => escapeHtml(formatText(vendor.contract?.data_ownership))],
    ["Exclusivity", (vendor) => escapeHtml(formatExclusivity(vendor.contract?.exclusivity))],
    ["Intro", (vendor) => `<a class="button no-print" href="${introMailto(vendor.name)}">Request Intro</a>`],
  ];
}

function csvValue(vendor, title, html) {
  if (title === "Verification") return vendor.verified ? "Verified" : "Vendor-Claimed";
  if (title === "Intro") return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function downloadCsv() {
  if (!lastChosen.length) return;
  const header = ["Field", ...lastChosen.map((vendor) => vendor.name)];
  const rows = comparisonRows()
    .filter(([title]) => title !== "Intro")
    .map(([title, fn]) => [title, ...lastChosen.map((vendor) => csvValue(vendor, title, fn(vendor)))]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "clearclaim-vendor-comparison.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function updatePrintMeta(chosen) {
  const generated = document.getElementById("print-generated");
  const vendors = document.getElementById("print-vendors");
  if (generated) generated.textContent = new Date().toLocaleString("en-US");
  if (vendors) vendors.textContent = chosen.length ? chosen.map((vendor) => vendor.name).join(", ") : "None selected";
  const actions = document.getElementById("compare-actions");
  if (actions) actions.hidden = chosen.length === 0;
}

function render(vendors, selected) {
  const root = document.getElementById("compare-root");
  const picker = document.getElementById("compare-picker");
  picker.innerHTML = vendors
    .map((vendor) => {
      const checked = selected.includes(vendor.slug) ? "checked" : "";
      return `<label class="check"><input type="checkbox" name="vendor" value="${escapeHtml(vendor.slug)}" ${checked}> ${escapeHtml(vendor.name)}</label>`;
    })
    .join("");

  const chosen = selected
    .map((slug) => vendors.find((vendor) => vendor.slug === slug))
    .filter(Boolean);
  lastChosen = chosen;
  updatePrintMeta(chosen);

  if (!chosen.length) {
    root.innerHTML = `<p class="empty">Select up to three vendors to compare. The URL updates so you can share the comparison.</p>`;
    return;
  }

  const headers = chosen
    .map(
      (vendor) => `<th>
        <a href="vendors/${encodeURIComponent(vendor.slug)}.html">${escapeHtml(vendor.name)}</a>
        <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}${verifiedBadge(vendor)}</div>
      </th>`
    )
    .join("");

  const row = (title, fn) => `<tr><th scope="row">${title}</th>${chosen.map((vendor) => cell(vendor, fn(vendor))).join("")}</tr>`;

  root.innerHTML = `<div class="table-wrap"><table class="compare-table">
    <thead><tr><th scope="col">Field</th>${headers}</tr></thead>
    <tbody>
      ${comparisonRows()
        .map(([title, fn]) => row(title, fn))
        .join("")}
    </tbody>
  </table></div>
  <p class="warning">Request Intro emails jason@velda.ai. Do not include patient information. Fields marked Not publicly disclosed were not published on the vendor website.</p>`;
}

function syncUrl(slugs) {
  const url = new URL(window.location.href);
  if (slugs.length) url.searchParams.set("vendors", slugs.join(","));
  else url.searchParams.delete("vendors");
  window.history.replaceState({}, "", url);
}

async function init() {
  const status = document.getElementById("status");
  try {
    const payload = await loadJson("./data/vendors.json");
    const vendors = payload.vendors ?? [];
    let selected = parseSlugs();
    render(vendors, selected);
    status.hidden = true;

    document.getElementById("compare-picker").addEventListener("change", () => {
      selected = [...document.querySelectorAll('#compare-picker input:checked')].map((input) => input.value).slice(0, 3);
      const boxes = [...document.querySelectorAll('#compare-picker input')];
      boxes.forEach((box) => {
        box.disabled = !box.checked && selected.length >= 3;
      });
      syncUrl(selected);
      render(vendors, selected);
    });
    document.getElementById("print-compare")?.addEventListener("click", () => window.print());
    document.getElementById("download-compare-csv")?.addEventListener("click", downloadCsv);
  } catch (error) {
    status.textContent = "Could not load vendor data.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
