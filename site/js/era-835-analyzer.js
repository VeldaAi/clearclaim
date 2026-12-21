import { escapeHtml, loadJson } from "./common.js";
import {
  analyze835,
  denialScorecardCsv,
  isActionableAdjustment,
} from "./era-835.js";

const PLAYBOOK_BASE = "../denial-codes/";
let lastSummary = null;
let denialIndex = new Map();
let mixChart = null;
let carcChart = null;

function money(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function moneyExact(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

function setStatus(message, isError = false) {
  const status = document.getElementById("era-status");
  status.hidden = !message;
  status.textContent = message || "";
  status.classList.toggle("is-error", isError);
}

function playbookFor(row) {
  return denialIndex.get(row.slug) || null;
}

function playbookLink(row) {
  const playbook = playbookFor(row);
  if (!playbook) return escapeHtml(row.key);
  return `<a href="${PLAYBOOK_BASE}${escapeHtml(row.slug)}.html">${escapeHtml(row.key)}</a>`;
}

function actionSteps(row) {
  const playbook = playbookFor(row);
  if (playbook?.first_steps?.length) {
    return `<ol>${playbook.first_steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>`;
  }
  if (row.group === "PR") {
    return "<p>Confirm the patient cost-share on the VOB, then bill the patient or secondary payer. This is usually not a clinical appeal.</p>";
  }
  if (row.carc === "45") {
    return "<p>Treat a correct in-network CO-45 as a contractual write-off. Appeal only if the allowed amount is below the contracted rate.</p>";
  }
  return "<p>Open the remit, match the CARC and remark codes to the claim, and follow the payer’s appeal or corrected-claim path. Official X12 wording is at x12.org.</p>";
}

function destroyCharts() {
  mixChart?.destroy();
  carcChart?.destroy();
  mixChart = null;
  carcChart = null;
}

function renderCharts(summary) {
  const fallback = document.getElementById("chart-fallback");
  const mixCanvas = document.getElementById("chart-mix");
  const carcCanvas = document.getElementById("chart-carc");
  destroyCharts();

  if (typeof Chart === "undefined") {
    fallback.hidden = false;
    fallback.innerHTML = `<p>Chart.js did not load. The KPI cards and tables below still show billed, paid, write-offs, and denial dollars.</p>
      <ul>
        <li>Billed ${money(summary.billed)}</li>
        <li>Paid ${money(summary.paid)}</li>
        <li>Contractual write-offs ${money(summary.contractualWriteOffs)}</li>
        <li>Actionable denials ${money(summary.actionableDenials)}</li>
      </ul>`;
    mixCanvas.hidden = true;
    carcCanvas.hidden = true;
    return;
  }

  fallback.hidden = true;
  mixCanvas.hidden = false;
  carcCanvas.hidden = false;

  mixChart = new Chart(mixCanvas, {
    type: "bar",
    data: {
      labels: ["Billed", "Paid", "Write-offs (CO-45)", "Actionable denials"],
      datasets: [
        {
          label: "Dollars",
          data: [summary.billed, summary.paid, summary.contractualWriteOffs, summary.actionableDenials],
          backgroundColor: ["#0f5f5c", "#1d5a38", "#8a5a12", "#8a2f24"],
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });

  const top = summary.carcBreakdown.filter((row) => isActionableAdjustment(row.group, row.carc)).slice(0, 8);
  const carcRows = top.length ? top : summary.carcBreakdown.slice(0, 8);
  carcChart = new Chart(carcCanvas, {
    type: "bar",
    data: {
      labels: carcRows.map((row) => row.key),
      datasets: [
        {
          label: "Dollar impact",
          data: carcRows.map((row) => row.amount),
          backgroundColor: "#8a2f24",
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true } },
    },
  });
}

function renderSummary(summary, sourceLabel) {
  lastSummary = summary;
  const output = document.getElementById("era-output");
  output.hidden = false;
  document.getElementById("print-generated").textContent = new Date().toLocaleString("en-US");
  document.getElementById("print-source").textContent = sourceLabel;

  const kpis = [
    ["Total billed", money(summary.billed)],
    ["Total paid", money(summary.paid)],
    ["Net collection rate", `${summary.collectionRate.toFixed(1)}%`],
    ["Contractual write-offs (CO-45)", money(summary.contractualWriteOffs)],
    ["Actionable denials", `${money(summary.actionableDenials)} · ${summary.actionableDenialCount} claims`],
    ["Patient responsibility (PR)", money(summary.patientResponsibility)],
  ];

  output.innerHTML = `
    <p class="muted">${escapeHtml(sourceLabel)} · ${summary.claimCount} claims · ${escapeHtml(summary.payerName || "Payer not named")}${
      summary.payeeName ? ` · Payee ${escapeHtml(summary.payeeName)}` : ""
    }</p>
    <div class="kpi-grid">
      ${kpis
        .map(
          ([label, value]) => `<article class="kpi-card"><p class="eyebrow">${escapeHtml(label)}</p><p class="calc-figure">${escapeHtml(
            value
          )}</p></article>`
        )
        .join("")}
    </div>
    <div class="chart-grid">
      <figure class="panel chart-panel">
        <figcaption>Billed vs paid vs write-offs vs actionable denials</figcaption>
        <div class="chart-frame"><canvas id="chart-mix" aria-label="Billed versus paid chart"></canvas></div>
      </figure>
      <figure class="panel chart-panel">
        <figcaption>Top denial reason codes by dollar impact</figcaption>
        <div class="chart-frame"><canvas id="chart-carc" aria-label="Top CARC dollar impact chart"></canvas></div>
      </figure>
    </div>
    <div id="chart-fallback" class="panel" hidden></div>
    <h2>Payer-by-payer scorecard</h2>
    <div class="table-wrap">
      <table class="compare-table">
        <thead><tr><th>Payer</th><th>Claims</th><th>Billed</th><th>Paid</th><th>Collection %</th><th>Denials $</th></tr></thead>
        <tbody>
          ${summary.payerScorecard
            .map(
              (row) => `<tr>
                <td>${escapeHtml(row.payer)}</td>
                <td>${row.claims}</td>
                <td>${moneyExact(row.billed)}</td>
                <td>${moneyExact(row.paid)}</td>
                <td>${row.collectionRate.toFixed(1)}%</td>
                <td>${moneyExact(row.denials)}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
    <h2>Actionable denial breakdown</h2>
    <p>Each CARC links to a ClearClaim appeal playbook when that page exists. CO-45 is shown as a contractual write-off. PR codes are patient responsibility.</p>
    <div class="table-wrap">
      <table class="compare-table">
        <thead><tr><th>CARC</th><th>Count</th><th>Amount</th><th>Plain-English action steps</th></tr></thead>
        <tbody>
          ${summary.carcBreakdown
            .map(
              (row) => `<tr>
                <td>${playbookLink(row)}<div class="muted">${
                  isActionableAdjustment(row.group, row.carc)
                    ? "Actionable denial"
                    : row.group === "PR"
                      ? "Patient responsibility"
                      : "Contractual or informational"
                }</div></td>
                <td>${row.count}</td>
                <td>${moneyExact(row.amount)}</td>
                <td>${actionSteps(row)}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
    <h2>Claim payment lines</h2>
    <div class="table-wrap">
      <table class="compare-table">
        <thead><tr><th>Claim</th><th>Payer</th><th>Status</th><th>Codes</th><th>Billed</th><th>Paid</th><th>PR</th><th>Remarks</th></tr></thead>
        <tbody>
          ${summary.claims
            .map(
              (claim) => `<tr>
                <td>${escapeHtml(claim.patientControlNumber)}</td>
                <td>${escapeHtml(claim.payerName)}</td>
                <td>${escapeHtml(claim.statusLabel)}</td>
                <td>${escapeHtml(claim.services.map((service) => service.procedure).filter(Boolean).join(", ") || "—")}</td>
                <td>${moneyExact(claim.billed)}</td>
                <td>${moneyExact(claim.paid)}</td>
                <td>${moneyExact(claim.patientResponsibility)}</td>
                <td>${escapeHtml(claim.remarks.join(", ") || "—")}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
    <p class="no-print button-row">
      <button class="button" type="button" id="download-csv">Download Denial Scorecard CSV</button>
      <button class="button button-ghost" type="button" id="print-report">Print / Save PDF Executive Report</button>
    </p>
  `;

  renderCharts(summary);
  document.getElementById("download-csv")?.addEventListener("click", downloadCsv);
  document.getElementById("print-report")?.addEventListener("click", () => window.print());
}

function downloadCsv() {
  if (!lastSummary) return;
  const blob = new Blob([denialScorecardCsv(lastSummary)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "clearclaim-835-denial-scorecard.csv";
  link.click();
  URL.revokeObjectURL(url);
}

async function analyzeText(text, sourceLabel) {
  const summary = analyze835(text);
  if (!summary.ok) {
    lastSummary = null;
    document.getElementById("era-output").hidden = true;
    setStatus(summary.error, true);
    return;
  }
  setStatus(`Parsed ${summary.claimCount} claims in this browser. Nothing was uploaded.`);
  renderSummary(summary, sourceLabel);
}

async function readFile(file) {
  if (!file) return;
  const name = file.name || "uploaded file";
  const text = await file.text();
  await analyzeText(text, `Local file: ${name}`);
}

async function loadSample() {
  setStatus("Loading the synthetic de-identified sample…");
  const response = await fetch("../../data/sample-bh-835.edi");
  if (!response.ok) throw new Error("Could not load the synthetic sample file.");
  const text = await response.text();
  await analyzeText(text, "Synthetic de-identified sample behavioral health 835 — not real patient or payer data");
}

function bindDropzone() {
  const zone = document.getElementById("dropzone");
  const input = document.getElementById("era-file");
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("is-dragover");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("is-dragover"));
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    readFile(file).catch((error) => setStatus(error.message, true));
  });
  input.addEventListener("change", () => {
    readFile(input.files?.[0]).catch((error) => setStatus(error.message, true));
  });
}

async function init() {
  try {
    const payload = await loadJson("../../data/denial-codes.json");
    denialIndex = new Map((payload.codes ?? []).map((code) => [code.id, code]));
  } catch (error) {
    console.error(error);
  }
  bindDropzone();
  document.getElementById("load-sample").addEventListener("click", () => {
    loadSample().catch((error) => setStatus(error.message, true));
  });
}

init();
