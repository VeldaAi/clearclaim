import { escapeHtml, loadJson } from "./common.js";

async function init() {
  const status = document.getElementById("status");
  const root = document.getElementById("formula-root");
  try {
    const scoring = await loadJson("./data/scoring.json");
    status.hidden = true;
    const rows = Object.entries(scoring.weights)
      .map(([key, weight]) => `<tr><td>${escapeHtml(key.replaceAll("_", " "))}</td><td>${weight}</td></tr>`)
      .join("");
    root.innerHTML = `
      <p>Scoring version ${escapeHtml(scoring.version)}. Weights sum to 100. Featured boost is <strong>${scoring.featured_boost}</strong>.</p>
      <div class="table-wrap"><table class="compare-table">
        <thead><tr><th>Factor</th><th>Weight</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p>${escapeHtml(scoring.notes)}</p>
      <h3>How a score is built</h3>
      <ol>
        <li>Level of care earns the full weight when the vendor lists the selected level.</li>
        <li>Facility size/volume earns 60% of its weight for a size match and 40% when monthly claim volume overlaps the selected band.</li>
        <li>Payer mix earns a proportional share of its weight for each selected payer the vendor supports.</li>
        <li>Billing model and EMR each earn full weight on an exact match.</li>
        <li>The two pain points split their weight evenly.</li>
        <li>If a vendor has not publicly disclosed a scored field, or the related list is empty, that factor is neutral: it earns half its weight and adds neither a fit reason nor a drawback.</li>
      </ol>
      <p>The questionnaire returns the top ${scoring.min_matches}–${scoring.max_matches} vendors by this score. Ties break alphabetically by vendor name. Featured Partner status is ignored.</p>
    `;
  } catch (error) {
    status.textContent = "Could not load scoring.json.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
