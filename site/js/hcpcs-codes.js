import { escapeHtml, loadJson } from "./common.js";

function money(value) {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function estimateHcpcsRevenue({ census, days, rate, denialPct, collectionPct, feePct }) {
  const gross = census * days * rate;
  const afterDenial = gross * (1 - denialPct / 100);
  const collected = afterDenial * (collectionPct / 100);
  const fee = collected * (feePct / 100);
  return {
    monthlyGross: gross,
    monthlyCollected: collected,
    monthlyFee: fee,
    monthlyNet: collected - fee,
    annualNet: (collected - fee) * 12,
  };
}

function renderCodes(codes) {
  const list = document.getElementById("code-list");
  list.innerHTML = codes
    .map(
      (item) => `<article class="note-card">
        <h2><a href="./${escapeHtml(item.code.toLowerCase())}.html">${escapeHtml(item.code)}</a></h2>
        <p>${escapeHtml(item.long)}</p>
        <p class="muted">${escapeHtml(item.bh_note)}</p>
      </article>`
    )
    .join("");
}

async function init() {
  const status = document.getElementById("status");
  const form = document.getElementById("hcpcs-form");
  const output = document.getElementById("hcpcs-output");
  try {
    const payload = await loadJson("../../data/hcpcs-bh.json");
    const codes = payload.codes ?? [];
    const select = form.code;
    for (const item of codes) {
      const option = document.createElement("option");
      option.value = item.code;
      option.textContent = `${item.code} · ${item.short}`;
      select.append(option);
    }
    renderCodes(codes);
    const source = document.getElementById("hcpcs-source");
    if (source) {
      source.innerHTML = `Descriptors come from the ${escapeHtml(payload.source.publisher)} ${escapeHtml(
        payload.source.file
      )}, updated ${escapeHtml(payload.source.updated)}. <a href="${escapeHtml(
        payload.source.url
      )}" rel="noopener noreferrer">CMS HCPCS quarterly update</a>. ${escapeHtml(payload.source.license_note)}`;
    }
    status.hidden = true;
  } catch (error) {
    status.textContent = "Could not load HCPCS data.";
    status.classList.add("is-error");
    console.error(error);
  }

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = estimateHcpcsRevenue({
      census: Number(form.census.value),
      days: Number(form.days.value),
      rate: Number(form.rate.value),
      denialPct: Number(form.denial.value),
      collectionPct: Number(form.collection.value),
      feePct: Number(form.fee.value),
    });
    const mix = Number(form.commercial.value) + Number(form.medicaid.value) + Number(form.medicare.value);
    output.innerHTML = `
      <h2>Estimated monthly collections for ${escapeHtml(form.code.value)}</h2>
      <p class="calc-figure">${money(result.monthlyCollected)}</p>
      <p>After a ${escapeHtml(form.fee.value)}% billing fee: <strong>${money(result.monthlyNet)}</strong> net, or ${money(
        result.annualNet
      )} per year.</p>
      <ul>
        <li>Gross charges: ${money(result.monthlyGross)}</li>
        <li>Billing-fee impact: ${money(result.monthlyFee)}</li>
        <li>Entered payer mix totals ${mix}% (commercial ${escapeHtml(form.commercial.value)} / Medicaid ${escapeHtml(
          form.medicaid.value
        )} / Medicare ${escapeHtml(form.medicare.value)}). Mix is recorded for planning; the rate you enter is the blended allowed amount.</li>
      </ul>
      <p class="muted">Math stays in your browser. Enter facility totals only. Do not enter patient information. This is a planning aid, not a reimbursement guarantee.</p>
    `;
  });
}

if (typeof document !== "undefined") init();
