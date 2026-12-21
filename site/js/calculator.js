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
  return {
    annual,
    low: annual * 0.35,
    high: annual * 0.7,
    collectionLeak,
    denialLeak,
    arDrag,
  };
}

function init() {
  const form = document.getElementById("calc-form");
  const output = document.getElementById("calc-output");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const billed = Number(form.billed.value);
    const collectionRate = Number(form.collection.value);
    const denialRate = Number(form.denial.value);
    const daysInAr = Number(form.ar.value);
    if (![billed, collectionRate, denialRate, daysInAr].every((value) => Number.isFinite(value) && value >= 0)) {
      output.innerHTML = `<p class="is-error">Enter non-negative numbers for every field.</p>`;
      return;
    }
    const result = estimateLeakage({ billed, collectionRate, denialRate, daysInAr });
    output.innerHTML = `
      <h2>Estimated annual revenue leakage</h2>
      <p class="calc-figure">${money(result.annual)}</p>
      <p>Recoverable range if operations move toward a 95% collection rate, 5% denial rate, and 35 days in AR: <strong>${money(result.low)} – ${money(result.high)}</strong>.</p>
      <ul>
        <li>Collection-rate gap: ${money(result.collectionLeak)}</li>
        <li>Denial-rate gap (half assumed recoverable): ${money(result.denialLeak)}</li>
        <li>AR carrying drag: ${money(result.arDrag)}</li>
      </ul>
      <p class="muted">This calculator runs entirely in your browser. It uses facility totals only. Do not enter patient-level figures.</p>
    `;
  });
}

if (typeof document !== "undefined") init();
