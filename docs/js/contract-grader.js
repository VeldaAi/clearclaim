const STORAGE_KEY = "clearclaim.contractGrader";

export const QUESTIONS = [
  { id: "notice", prompt: "Is the termination notice longer than 60 days?", risk: "Negotiate the notice window down to 30 days, or 60 at most." },
  { id: "autorenew", prompt: "Does the contract auto-renew (continue unless you cancel) without a clear opt-out window?", risk: "Add a written non-renewal deadline and calendar it." },
  { id: "tail", prompt: "Do tail fees (charges that can continue after you leave) continue on A/R for months after exit?", risk: "Cap tail fees and define which claims stay with the outgoing vendor." },
  { id: "ownership", prompt: "Does the vendor own claim files, ERAs (payer remittance files), or denial workpapers?", risk: "Require facility ownership of the billing record." },
  { id: "export", prompt: "Is data export limited, proprietary, or unavailable in CSV?", risk: "Require a documented CSV or standard export before go-live." },
  { id: "exclusive", prompt: "Does the contract require exclusivity that blocks a transition vendor?", risk: "Remove exclusivity or carve out a transition period." },
  { id: "gross", prompt: "Is the fee charged on gross charges rather than net collections?", risk: "Define the fee basis in writing, including contractual adjustments." },
  { id: "addons", prompt: "Are statement, appeal, or setup fees uncapped or easy to miss?", risk: "Cap add-on fees and list every billable extra." },
  { id: "sla", prompt: "Are denial-turnaround or reporting SLAs missing?", risk: "Add denial SLAs and a weekly reporting cadence." },
  { id: "increase", prompt: "Can fees rise automatically without a written notice window?", risk: "Require advance written notice and a right to exit." },
];

export function gradeContract(answers) {
  let riskPoints = 0;
  const flags = [];
  for (const question of QUESTIONS) {
    const value = answers[question.id] || "unknown";
    if (value === "yes") {
      riskPoints += 10;
      flags.push({ id: question.id, level: "red", text: question.risk });
    } else if (value === "unknown") {
      riskPoints += 4;
      flags.push({ id: question.id, level: "yellow", text: `Unknown: ${question.prompt} ${question.risk}` });
    } else {
      flags.push({ id: question.id, level: "green", text: `No red flag recorded: ${question.prompt}` });
    }
  }
  const score = Math.max(0, 100 - riskPoints);
  let grade = "A";
  if (score < 90) grade = "B";
  if (score < 75) grade = "C";
  if (score < 60) grade = "D";
  if (score < 45) grade = "F";
  return { score, grade, flags, riskPoints };
}

function readAnswers(form) {
  const answers = {};
  for (const question of QUESTIONS) {
    answers[question.id] = form.querySelector(`[name="${question.id}"]:checked`)?.value || "unknown";
  }
  return answers;
}

function renderQuestions() {
  const root = document.getElementById("grader-questions");
  root.innerHTML = QUESTIONS.map(
    (question, index) => `<fieldset class="panel">
      <legend>${index + 1}. ${question.prompt}</legend>
      <div class="choice-grid">
        <label class="check"><input type="radio" name="${question.id}" value="yes"> Yes</label>
        <label class="check"><input type="radio" name="${question.id}" value="no"> No</label>
        <label class="check"><input type="radio" name="${question.id}" value="unknown" checked> Unknown</label>
      </div>
    </fieldset>`
  ).join("");
}

function renderResult(result) {
  const output = document.getElementById("grader-output");
  const negotiate = result.flags.filter((flag) => flag.level !== "green");
  output.innerHTML = `
    <h2>Contract risk grade: ${result.grade}</h2>
    <p class="calc-figure">${result.score}/100 friendliness</p>
    <p>This grader is a negotiation aid, not legal advice.</p>
    <ul class="flag-list">${result.flags
      .map((flag) => `<li class="grade-${flag.level}">${flag.text}</li>`)
      .join("")}</ul>
    <h3>Negotiation checklist</h3>
    <ol>${negotiate.map((flag) => `<li>${flag.text}</li>`).join("") || "<li>No negotiation items from the answers given.</li>"}</ol>
    <p><button class="button" type="button" id="print-grade">Print / save checklist</button></p>
  `;
  document.getElementById("print-grade")?.addEventListener("click", () => window.print());
}

function init() {
  renderQuestions();
  const form = document.getElementById("grader-form");
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved) {
      for (const [key, value] of Object.entries(saved)) {
        const input = form.querySelector(`[name="${key}"][value="${value}"]`);
        if (input) input.checked = true;
      }
    }
  } catch {
    /* ignore */
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const answers = readAnswers(form);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    renderResult(gradeContract(answers));
  });
}

if (typeof document !== "undefined") init();
