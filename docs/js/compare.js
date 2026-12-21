import {
  escapeHtml,
  featuredBadge,
  formatCoverage,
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
} from "./common.js";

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

  if (!chosen.length) {
    root.innerHTML = `<p class="empty">Select up to three vendors to compare. The URL updates so you can share the comparison.</p>`;
    return;
  }

  const headers = chosen
    .map(
      (vendor) => `<th>
        <a href="vendor.html?slug=${encodeURIComponent(vendor.slug)}">${escapeHtml(vendor.name)}</a>
        <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}</div>
      </th>`
    )
    .join("");

  const row = (title, fn) => `<tr><th scope="row">${title}</th>${chosen.map((vendor) => cell(vendor, fn(vendor))).join("")}</tr>`;

  root.innerHTML = `<div class="table-wrap"><table class="compare-table">
    <thead><tr><th scope="col">Field</th>${headers}</tr></thead>
    <tbody>
      ${row("Headquarters", (vendor) => escapeHtml(formatLocation(vendor)))}
      ${row("Pricing", (vendor) => escapeHtml(pricingSummary(vendor)))}
      ${row("Model", (vendor) => escapeHtml(label("pricing", vendor.pricing?.model)))}
      ${row("Levels of care", (vendor) => escapeHtml(formatList(vendor.levels_of_care, "level_of_care")))}
      ${row("EMRs", (vendor) => escapeHtml(formatList(vendor.emrs, "emr")))}
      ${row("States", (vendor) => escapeHtml(formatCoverage(vendor)))}
      ${row("Collection rate", (vendor) => `${escapeHtml(formatMetric("collection_rate_pct", vendor.metrics?.collection_rate_pct?.value))} ${metricBadge(vendor.metrics?.collection_rate_pct)}`)}
      ${row("Denial rate", (vendor) => `${escapeHtml(formatMetric("denial_rate_pct", vendor.metrics?.denial_rate_pct?.value))} ${metricBadge(vendor.metrics?.denial_rate_pct)}`)}
      ${row("Days in AR", (vendor) => `${escapeHtml(formatMetric("days_in_ar", vendor.metrics?.days_in_ar?.value))} ${metricBadge(vendor.metrics?.days_in_ar)}`)}
      ${row("Termination notice", (vendor) => escapeHtml(formatNoticeDays(vendor.contract?.termination_notice_days)))}
      ${row("Tail fees", (vendor) => escapeHtml(formatText(vendor.contract?.tail_fees)))}
      ${row("Data ownership", (vendor) => escapeHtml(formatText(vendor.contract?.data_ownership)))}
      ${row("Intro", (vendor) => `<a class="button" href="${introMailto(vendor.name)}">Request Intro</a>`)}
    </tbody>
  </table></div>
  <p class="warning">Request Intro emails jason@velda.ai. Do not include patient information.</p>`;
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
  } catch (error) {
    status.textContent = "Could not load vendor data.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
