import { escapeHtml, label } from "./common.js";

const QUESTIONS = [
  "Which levels of care do you bill every week, and which do you decline?",
  "Which EMRs do you support with a live integration versus a manual export?",
  "Who owns the claim record, ERA files, and denial workpapers?",
  "What is the termination notice period, and does the contract auto-renew?",
  "What tail fees apply to claims still in process after exit?",
  "Is pricing a percent of collections, a flat fee, per claim, or a hybrid?",
  "Are there monthly minimums, setup fees, or patient-statement fees?",
  "How do you define collection rate, and is it gross or net of contractual adjustments?",
  "What is your current denial rate for programs like ours, and how is it measured?",
  "What is median days in AR for similar facilities?",
  "Who handles credentialing, and how long does payer enrollment usually take?",
  "How quickly are denials worked, and who writes the appeal?",
  "What reports will our leadership see each week?",
  "How do you handle Medicaid authorization and concurrent review support?",
  "Where is our data stored, and who can access it?",
  "What happens to open claims if we switch vendors mid-month?",
  "Do you require exclusivity?",
  "How are underpayments identified and recovered?",
  "What is the escalation path when a payer stalls?",
  "Can you provide facility references that we may contact privately?",
];

function selected(form, name) {
  return [...form.querySelectorAll(`[name="${name}"]:checked`)].map((input) => input.value);
}

function volumeLabel(value) {
  return {
    under_200: "Under 200 claims / month",
    "200_800": "200–800 claims / month",
    "800_2500": "800–2,500 claims / month",
    over_2500: "Over 2,500 claims / month",
  }[value] || value;
}

export function buildRfp(answers) {
  const levels = answers.levels.map((item) => label("level_of_care", item)).join(", ") || "Not specified";
  const pains = answers.pains.map((item) => label("pain_points", item) || item).join(", ") || "Not specified";
  const extra = [];
  if (answers.levels.includes("detox") || answers.levels.includes("residential")) {
    extra.push("Describe your concurrent-review process for detox and residential continued stays.");
  }
  if (answers.levels.includes("iop") || answers.levels.includes("php")) {
    extra.push("How do you reconcile IOP/PHP attendance to billed units or per-diem days?");
  }
  if (answers.emr) {
    extra.push(`Show how claims move from ${label("emr", answers.emr)} to the clearinghouse, including rejection handling.`);
  }
  const questions = [...QUESTIONS, ...extra];
  const markdown = [
    "# ClearClaim billing RFP",
    "",
    "This questionnaire is for facility operators. Do not include patient information.",
    "",
    `- Levels of care: ${levels}`,
    `- EMR: ${label("emr", answers.emr)}`,
    `- Monthly claim volume: ${volumeLabel(answers.volume)}`,
    `- Top pain points: ${pains}`,
    "",
    "## Vendor questions",
    ...questions.map((question, index) => `${index + 1}. ${question}`),
    "",
    "## 30/60/90-day switching timeline",
    "### Days 1–30",
    "- Read the current contract for notice, auto-renew, and tail fees.",
    "- Export claims, ERAs, credentialing files, and denial logs.",
    "- Confirm data ownership in writing.",
    "### Days 31–60",
    "- Map open AR by payer and age.",
    "- Choose a cutover date that avoids a double-billing gap.",
    "- Notify payers and the clearinghouse if the submitter changes.",
    "### Days 61–90",
    "- Keep an overlap plan for appeals already in flight.",
    "- Reconcile the first remits from the new vendor against the old aging report.",
    "- Hold a 90-day denial and cash review.",
  ].join("\n");
  return { questions, markdown, levels, pains };
}

function matchUrl(answers) {
  const params = new URLSearchParams();
  if (answers.levels[0]) params.set("level_of_care", answers.levels[0]);
  if (answers.emr) params.set("emr", answers.emr);
  if (answers.volume) params.set("monthly_volume", answers.volume);
  if (answers.pains.length) params.set("pain_points", answers.pains.slice(0, 2).join(","));
  return `../../match.html?${params.toString()}`;
}

function render(answers) {
  const built = buildRfp(answers);
  const output = document.getElementById("rfp-output");
  output.innerHTML = `
    <article class="print-doc">
      <h2>Custom RFP questionnaire</h2>
      <p>Levels: ${escapeHtml(built.levels)}. EMR: ${escapeHtml(label("emr", answers.emr))}. Volume: ${escapeHtml(
        volumeLabel(answers.volume)
      )}.</p>
      <ol>${built.questions.map((question) => `<li>${escapeHtml(question)}</li>`).join("")}</ol>
      <h2>30/60/90-day switching plan</h2>
      <h3>Days 1–30</h3>
      <ul>
        <li>Read the current contract for notice, auto-renew, and tail fees.</li>
        <li>Export claims, ERAs, credentialing files, and denial logs.</li>
        <li>Confirm data ownership in writing.</li>
      </ul>
      <h3>Days 31–60</h3>
      <ul>
        <li>Map open AR by payer and age.</li>
        <li>Choose a cutover date that avoids a double-billing gap.</li>
        <li>Notify payers and the clearinghouse if the submitter changes.</li>
      </ul>
      <h3>Days 61–90</h3>
      <ul>
        <li>Keep an overlap plan for appeals already in flight.</li>
        <li>Reconcile the first remits from the new vendor against the old aging report.</li>
        <li>Hold a 90-day denial and cash review.</li>
      </ul>
    </article>
    <p class="no-print">
      <button class="button" type="button" id="print-rfp">Print / save as PDF</button>
      <button class="button button-ghost" type="button" id="copy-rfp">Copy markdown</button>
      <a class="button button-ghost" href="${matchUrl(answers)}">Find matching billers</a>
    </p>
  `;
  document.getElementById("print-rfp")?.addEventListener("click", () => window.print());
  document.getElementById("copy-rfp")?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(built.markdown);
  });
}

function init() {
  const form = document.getElementById("rfp-form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render({
      levels: selected(form, "levels"),
      emr: form.emr.value,
      volume: form.volume.value,
      pains: selected(form, "pains"),
    });
  });
}

if (typeof document !== "undefined") init();
