import { escapeHtml, label, loadJson } from "./common.js";

async function init() {
  const status = document.getElementById("status");
  const root = document.getElementById("benchmark-root");
  try {
    const data = await loadJson("./data/benchmarks.json");
    status.hidden = true;
    const note = `<p class="warning">${escapeHtml(data.transparency_note)}</p>`;
    if (!data.published) {
      root.innerHTML = `${note}
        <div class="empty">
          <h2>Benchmarks are not published yet</h2>
          <p>Status: <strong>${escapeHtml(data.status)}</strong>. Live verified vendors: ${data.live_verified_count}. Sample listings: ${data.sample_count}.</p>
          <p>ClearClaim publishes typical fee and contract norms only when a level-of-care cohort has at least ${data.min_cohort_size} live, verified, non-sample profiles. Sample data never enters the averages.</p>
        </div>`;
      return;
    }

    const rows = data.cohorts
      .map(
        (cohort) => `<tr>
          <td>${escapeHtml(label("level_of_care", cohort.level_of_care))}</td>
          <td>${cohort.n}</td>
          <td>${cohort.median_fee_percent_min ?? "—"}</td>
          <td>${cohort.median_termination_notice_days ?? "—"}</td>
          <td>${Math.round(cohort.share_auto_renew * 100)}%</td>
        </tr>`
      )
      .join("");

    root.innerHTML = `${note}
      <div class="table-wrap"><table class="compare-table">
        <thead><tr><th>Level of care</th><th>n</th><th>Median fee % (min)</th><th>Median termination notice (days)</th><th>Auto-renew share</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
  } catch (error) {
    status.textContent = "Could not load benchmarks.";
    status.classList.add("is-error");
    console.error(error);
  }
}

init();
