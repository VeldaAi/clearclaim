function money(value) {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function estimateLeakage({ billed, collectionRate, denialRate, daysInAr }) {
  const annualBilled = billed * 12;
  const targetCollection = 95;
  const targetDenial = 5;
  const targetDays = 35;
  const collectionGap = Math.max(0, targetCollection - collectionRate) / 100;
  const denialGap = Math.max(0, denialRate - targetDenial) / 100;
  const arGap = Math.max(0, daysInAr - targetDays) / 365;
  const collectionLeak = annualBilled * collectionGap;
  const denialLeak = annualBilled * denialGap * 0.5;
  const arDrag = annualBilled * (collectionRate / 100) * arGap * 0.08;
  const annual = collectionLeak + denialLeak + arDrag;
  const monthlyCollected = billed * (collectionRate / 100);
  return {
    annual,
    low: annual * 0.35,
    high: annual * 0.7,
    collectionLeak,
    denialLeak,
    arDrag,
    monthly: annual / 12,
    monthlyCollected,
    annualCollected: monthlyCollected * 12,
    monthlyCollectionLeak: collectionLeak / 12,
    monthlyDenialLeak: denialLeak / 12,
    monthlyArDrag: arDrag / 12,
  };
}

let monthlyChart = null;
let annualChart = null;

function readInputs(form) {
  return {
    billed: Number(form.billed.value),
    collectionRate: Number(form.collection.value),
    denialRate: Number(form.denial.value),
    daysInAr: Number(form.ar.value),
  };
}

function syncPair(form, name) {
  const number = form.elements[name];
  const range = form.elements[`${name}-range`];
  if (!number || !range) return;
  range.value = number.value;
}

function destroyCharts() {
  monthlyChart?.destroy();
  annualChart?.destroy();
  monthlyChart = null;
  annualChart = null;
}

function chartConfig(collected, denial, ar, underpay) {
  return {
    type: "bar",
    data: {
      labels: ["Current collected revenue", "Estimated recoverable leakage"],
      datasets: [
        {
          label: "Collected revenue",
          data: [collected, 0],
          backgroundColor: "#0f5f5c",
          stack: "audit",
        },
        {
          label: "Denial leakage",
          data: [0, denial],
          backgroundColor: "#8a2f24",
          stack: "audit",
        },
        {
          label: "A/R aging / slow-pay impact",
          data: [0, ar],
          backgroundColor: "#8a5a12",
          stack: "audit",
        },
        {
          label: "Underpayment / VOB gaps",
          data: [0, underpay],
          backgroundColor: "#3d4a5c",
          stack: "audit",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true },
      },
    },
  };
}

function renderCharts(result) {
  const fallback = document.getElementById("chart-fallback");
  const monthlyCanvas = document.getElementById("chart-monthly");
  const annualCanvas = document.getElementById("chart-annual");
  destroyCharts();
  if (typeof Chart === "undefined") {
    fallback.hidden = false;
    fallback.textContent = "Chart.js did not load. The dollar figures below still update from your inputs.";
    return;
  }
  fallback.hidden = true;
  monthlyChart = new Chart(
    monthlyCanvas,
    chartConfig(result.monthlyCollected, result.monthlyDenialLeak, result.monthlyArDrag, result.monthlyCollectionLeak)
  );
  annualChart = new Chart(
    annualCanvas,
    chartConfig(result.annualCollected, result.denialLeak, result.arDrag, result.collectionLeak)
  );
}

function renderResult(result, inputs) {
  const output = document.getElementById("calc-output");
  document.getElementById("print-generated").textContent = new Date().toLocaleString("en-US");
  document.getElementById("print-inputs").textContent =
    `Monthly billed ${money(inputs.billed)} · Collection ${inputs.collectionRate}% · Denial ${inputs.denialRate}% · Days in AR ${inputs.daysInAr}`;
  output.innerHTML = `
    <h2>Estimated annual revenue leakage</h2>
    <p class="calc-figure">${money(result.annual)}</p>
    <p>Monthly leakage estimate: <strong>${money(result.monthly)}</strong>. Current collected revenue: <strong>${money(result.monthlyCollected)}</strong> per month, <strong>${money(result.annualCollected)}</strong> annualized.</p>
    <p>Recoverable range if operations move toward a 95% collection rate, 5% denial rate, and 35 days in AR: <strong>${money(result.low)} – ${money(result.high)}</strong>.</p>
    <div class="kpi-grid">
      <article class="kpi-card"><p class="eyebrow">Denial leakage</p><p class="calc-figure">${money(result.denialLeak)}</p><p class="muted">${money(result.monthlyDenialLeak)} / month</p></article>
      <article class="kpi-card"><p class="eyebrow">A/R aging / slow-pay</p><p class="calc-figure">${money(result.arDrag)}</p><p class="muted">${money(result.monthlyArDrag)} / month</p></article>
      <article class="kpi-card"><p class="eyebrow">Underpayment / VOB gaps</p><p class="calc-figure">${money(result.collectionLeak)}</p><p class="muted">${money(result.monthlyCollectionLeak)} / month</p></article>
    </div>
    <div class="chart-grid">
      <figure class="panel chart-panel">
        <figcaption>Monthly collected revenue vs recoverable leakage</figcaption>
        <div class="chart-frame"><canvas id="chart-monthly" aria-label="Monthly leakage chart"></canvas></div>
      </figure>
      <figure class="panel chart-panel">
        <figcaption>12-month collected revenue vs recoverable leakage</figcaption>
        <div class="chart-frame"><canvas id="chart-annual" aria-label="Annual leakage chart"></canvas></div>
      </figure>
    </div>
    <div id="chart-fallback" class="panel" hidden></div>
    <p class="muted">This calculator runs entirely in your browser. It uses facility totals only. Do not enter patient-level figures.</p>
    <p class="no-print"><button class="button" type="button" id="print-audit">Print / Save PDF Audit Report</button></p>
  `;
  renderCharts(result);
  document.getElementById("print-audit")?.addEventListener("click", () => window.print());
}

function update(form) {
  const output = document.getElementById("calc-output");
  const inputs = readInputs(form);
  if (![inputs.billed, inputs.collectionRate, inputs.denialRate, inputs.daysInAr].every((value) => Number.isFinite(value) && value >= 0)) {
    output.innerHTML = `<p class="is-error">Enter non-negative numbers for every field.</p>`;
    return;
  }
  renderResult(estimateLeakage(inputs), inputs);
}

function init() {
  const form = document.getElementById("calc-form");
  for (const name of ["billed", "collection", "denial", "ar"]) {
    syncPair(form, name);
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    update(form);
  });
  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type === "range") {
      const number = form.elements[target.name.replace(/-range$/, "")];
      if (number) number.value = target.value;
    } else if (target.type === "number") {
      syncPair(form, target.name);
    }
    update(form);
  });
  update(form);
}

if (typeof document !== "undefined") init();
