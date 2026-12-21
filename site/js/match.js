import { escapeHtml, featuredBadge, introMailto, loadJson, sampleBadge } from "./common.js";
import { rankMatches } from "./score.js";

function selectedValues(form, name) {
  return [...form.querySelectorAll(`[name="${name}"]:checked`)].map((input) => input.value);
}

function readAnswers(form) {
  return {
    level_of_care: form.level_of_care.value,
    facility_size: form.facility_size.value,
    monthly_volume: form.monthly_volume.value,
    payer_mix: selectedValues(form, "payer_mix"),
    billing_model: form.billing_model.value,
    emr: form.emr.value,
    pain_points: selectedValues(form, "pain_points").slice(0, 2),
  };
}

function renderResults(matches, vendors) {
  const root = document.getElementById("match-results");
  root.innerHTML = matches
    .map((match, index) => {
      const vendor = vendors.find((item) => item.slug === match.slug);
      const reasons = match.reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("");
      const drawbacks = match.drawbacks.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
      return `<article class="vendor-card">
        <p class="eyebrow">Match ${index + 1} · score ${match.score}</p>
        <div class="badge-row">${featuredBadge(vendor)}${sampleBadge(vendor)}</div>
        <h2><a href="vendors/${encodeURIComponent(match.slug)}.html">${escapeHtml(match.name)}</a></h2>
        <h3>Why it fits</h3>
        <ul>${reasons || "<li>Partial fit based on the public scoring weights.</li>"}</ul>
        <h3>Watch-outs</h3>
        <ul>${drawbacks || "<li>No major mismatches on the scored fields.</li>"}</ul>
        <p><a class="button" href="${introMailto(match.name)}">Request Intro</a></p>
      </article>`;
    })
    .join("");
}

function applyQuery(form) {
  const params = new URLSearchParams(window.location.search);
  for (const name of ["level_of_care", "facility_size", "monthly_volume", "billing_model", "emr"]) {
    const value = params.get(name);
    if (value && form[name]) form[name].value = value;
  }
  const pains = (params.get("pain_points") || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 2);
  if (pains.length) {
    form.querySelectorAll('[name="pain_points"]').forEach((input) => {
      input.checked = pains.includes(input.value);
    });
  }
}

async function init() {
  const form = document.getElementById("match-form");
  const status = document.getElementById("status");
  applyQuery(form);
  const painInputs = [...form.querySelectorAll('[name="pain_points"]')];

  painInputs.forEach((input) => {
    input.addEventListener("change", () => {
      const checked = painInputs.filter((item) => item.checked);
      if (checked.length > 2) input.checked = false;
    });
  });

  try {
    const [payload, scoring] = await Promise.all([
      loadJson("./data/vendors.json"),
      loadJson("./data/scoring.json"),
    ]);
    const vendors = payload.vendors ?? [];
    status.hidden = true;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const answers = readAnswers(form);
      if (answers.payer_mix.length === 0 || answers.pain_points.length !== 2) {
        status.hidden = false;
        status.classList.add("is-error");
        status.textContent = "Select at least one payer type and exactly two pain points.";
        return;
      }
      status.hidden = true;
      const matches = rankMatches(vendors, answers, scoring);
      renderResults(matches, vendors);
      document.getElementById("match-results").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  } catch (error) {
    status.textContent = "Could not load scoring data.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
