const CONTRACTUAL_CARCS = new Set(["45", "42", "253"]);
const ACTIONABLE_GROUPS = new Set(["CO", "OA", "PI"]);

export const CLAIM_STATUS = {
  1: "Processed as primary",
  2: "Processed as secondary",
  3: "Processed as tertiary",
  4: "Denied",
  19: "Processed as primary, forwarded",
  20: "Processed as secondary, forwarded",
  21: "Processed as tertiary, forwarded",
  22: "Reversal of previous payment",
  23: "Not our claim, forwarded",
  25: "Predetermination pricing only",
};

function moneyNumber(value) {
  if (value == null || value === "") return 0;
  const parsed = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function carcKey(group, carc) {
  return `${String(group || "").toUpperCase()}-${String(carc || "").trim()}`;
}

export function carcSlug(group, carc) {
  return carcKey(group, carc).toLowerCase();
}

export function isContractualAdjustment(group, carc) {
  return String(group || "").toUpperCase() === "CO" && CONTRACTUAL_CARCS.has(String(carc || "").trim());
}

export function isPatientResponsibility(group) {
  return String(group || "").toUpperCase() === "PR";
}

export function isActionableAdjustment(group, carc) {
  const normalizedGroup = String(group || "").toUpperCase();
  if (isPatientResponsibility(normalizedGroup)) return false;
  if (isContractualAdjustment(normalizedGroup, carc)) return false;
  return ACTIONABLE_GROUPS.has(normalizedGroup);
}

export function detectDelimiters(raw) {
  const text = String(raw ?? "").replace(/^\uFEFF/, "");
  const isaIndex = text.indexOf("ISA");
  if (isaIndex === -1) {
    const hasTilde = text.includes("~");
    return {
      element: "*",
      component: ":",
      segment: hasTilde ? "~" : /\r?\n/.test(text) ? "\n" : "~",
      repetition: "^",
    };
  }

  const isa = text.slice(isaIndex);
  const element = isa.charAt(3) || "*";
  let cursor = 2;
  for (let i = 0; i < 16; i += 1) {
    const next = isa.indexOf(element, cursor + 1);
    if (next === -1) break;
    cursor = next;
  }
  const component = isa.charAt(cursor + 1) || ":";
  let segment = isa.charAt(cursor + 2) || "~";
  if (segment === "\r") segment = "\n";
  if (segment !== "~" && segment !== "\n") {
    segment = isa.includes("~") ? "~" : "\n";
  }
  const repetition = isa.length > 82 ? isa.charAt(82) : "^";
  return { element, component, segment, repetition };
}

function splitSegments(text, segmentTerminator) {
  const normalized = String(text ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const source =
    segmentTerminator === "\n"
      ? normalized
      : normalized.replace(/\n/g, "");
  return source
    .split(segmentTerminator)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function parseCas(elements) {
  const group = (elements[1] || "").toUpperCase();
  const adjustments = [];
  for (let i = 2; i < elements.length; i += 3) {
    const carc = (elements[i] || "").trim();
    if (!carc) continue;
    adjustments.push({
      group,
      carc,
      amount: moneyNumber(elements[i + 1]),
      quantity: elements[i + 2] ? moneyNumber(elements[i + 2]) : null,
      key: carcKey(group, carc),
    });
  }
  return adjustments;
}

function procedureCode(composite, component) {
  if (!composite) return "";
  const parts = String(composite).split(component);
  return (parts[1] || parts[0] || "").trim();
}

function emptyClaim(payerName) {
  return {
    patientControlNumber: "",
    statusCode: "",
    statusLabel: "",
    billed: 0,
    paid: 0,
    patientResponsibility: 0,
    payerClaimId: "",
    payerName,
    adjustments: [],
    services: [],
    remarks: [],
  };
}

export function parse835(raw) {
  const text = String(raw ?? "");
  if (!text.trim()) {
    return { ok: false, error: "The file is empty. Choose an X12 835 remittance file or load the synthetic sample." };
  }

  const delimiters = detectDelimiters(text);
  const segments = splitSegments(text, delimiters.segment);
  if (!segments.length) {
    return { ok: false, error: "No X12 segments were found. Confirm the file uses ~ or newline segment terminators." };
  }

  const has835Marker = segments.some((segment) => {
    const id = segment.split(delimiters.element)[0];
    return id === "ST" || id === "BPR" || id === "CLP" || id === "ISA";
  });
  if (!has835Marker) {
    return { ok: false, error: "This does not look like an X12 835 remittance. Expected ISA, ST, BPR, or CLP segments." };
  }

  let payerName = "Unknown payer";
  let payeeName = "";
  let paymentAmount = 0;
  let paymentDate = "";
  let traceNumber = "";
  let transactionCount = 0;
  const payersSeen = [];
  const claims = [];
  let currentClaim = null;
  let currentService = null;
  let sawClp = false;
  let sawSt835 = false;

  const pushClaim = () => {
    if (currentClaim) claims.push(currentClaim);
    currentClaim = null;
    currentService = null;
  };

  for (const segment of segments) {
    const elements = segment.split(delimiters.element);
    const id = elements[0];

    if (id === "ST") {
      if (elements[1] === "835") sawSt835 = true;
      transactionCount += 1;
      continue;
    }
    if (id === "BPR") {
      paymentAmount += moneyNumber(elements[2]);
      paymentDate = elements[16] || paymentDate;
      continue;
    }
    if (id === "TRN") {
      traceNumber = elements[2] || traceNumber;
      continue;
    }
    if (id === "N1") {
      if (elements[1] === "PR") {
        payerName = elements[2] || payerName;
        if (payerName && !payersSeen.includes(payerName)) payersSeen.push(payerName);
      }
      if (elements[1] === "PE") payeeName = elements[2] || payeeName;
      continue;
    }
    if (id === "LX") {
      continue;
    }
    if (id === "CLP") {
      pushClaim();
      sawClp = true;
      currentClaim = emptyClaim(payerName);
      currentClaim.patientControlNumber = elements[1] || "";
      currentClaim.statusCode = elements[2] || "";
      currentClaim.statusLabel = CLAIM_STATUS[elements[2]] || `Status ${elements[2] || "unknown"}`;
      currentClaim.billed = moneyNumber(elements[3]);
      currentClaim.paid = moneyNumber(elements[4]);
      currentClaim.patientResponsibility = moneyNumber(elements[5]);
      currentClaim.payerClaimId = elements[7] || "";
      continue;
    }
    if (!currentClaim) continue;

    if (id === "CAS") {
      const adjustments = parseCas(elements);
      if (currentService) currentService.adjustments.push(...adjustments);
      else currentClaim.adjustments.push(...adjustments);
      continue;
    }
    if (id === "SVC") {
      currentService = {
        procedure: procedureCode(elements[1], delimiters.component),
        billed: moneyNumber(elements[2]),
        paid: moneyNumber(elements[3]),
        units: moneyNumber(elements[5] || elements[7] || 0),
        adjustments: [],
        remarks: [],
      };
      currentClaim.services.push(currentService);
      continue;
    }
    if (id === "LQ" && (elements[1] === "HE" || !elements[1])) {
      const remark = (elements[2] || elements[1] || "").trim();
      if (!remark) continue;
      if (currentService) currentService.remarks.push(remark);
      currentClaim.remarks.push(remark);
    }
  }
  pushClaim();

  if (!sawSt835 && !sawClp) {
    return { ok: false, error: "No 835 claim payment loops were found. The file may be an 837 claim file or an incomplete remit." };
  }
  if (!claims.length) {
    return { ok: false, error: "The 835 parsed, but it contained no CLP claim payment segments." };
  }

  return {
    ok: true,
    delimiters,
    payerName: payersSeen.length > 1 ? payersSeen.join(" · ") : payerName,
    payers: payersSeen,
    payeeName,
    paymentAmount: roundMoney(paymentAmount),
    paymentDate,
    traceNumber,
    transactionCount,
    claims,
  };
}

function addAmount(map, key, amount, extra = {}) {
  const current = map.get(key) || { key, amount: 0, count: 0, ...extra };
  current.amount = roundMoney(current.amount + amount);
  current.count += 1;
  map.set(key, current);
}

function claimAdjustments(claim) {
  const serviceAdjustments = claim.services.flatMap((service) => service.adjustments);
  return serviceAdjustments.length ? serviceAdjustments : claim.adjustments;
}

export function summarize835(parsed) {
  if (!parsed?.ok) {
    return parsed;
  }

  const payers = new Map();
  const carcs = new Map();
  let billed = 0;
  let paid = 0;
  let patientResponsibility = 0;
  let contractualWriteOffs = 0;
  let actionableDenials = 0;
  let actionableDenialCount = 0;

  for (const claim of parsed.claims) {
    billed += claim.billed;
    paid += claim.paid;
    patientResponsibility += claim.patientResponsibility;

    const payer = payers.get(claim.payerName) || {
      payer: claim.payerName,
      claims: 0,
      billed: 0,
      paid: 0,
      denials: 0,
      patientResponsibility: 0,
    };
    payer.claims += 1;
    payer.billed = roundMoney(payer.billed + claim.billed);
    payer.paid = roundMoney(payer.paid + claim.paid);
    payer.patientResponsibility = roundMoney(payer.patientResponsibility + claim.patientResponsibility);

    const adjustments = claimAdjustments(claim);
    let claimActionable = 0;
    for (const adjustment of adjustments) {
      addAmount(carcs, adjustment.key, adjustment.amount, {
        group: adjustment.group,
        carc: adjustment.carc,
        slug: carcSlug(adjustment.group, adjustment.carc),
      });
      if (isContractualAdjustment(adjustment.group, adjustment.carc)) {
        contractualWriteOffs += adjustment.amount;
      } else if (isActionableAdjustment(adjustment.group, adjustment.carc)) {
        actionableDenials += adjustment.amount;
        claimActionable += adjustment.amount;
      }
    }
    if (claim.statusCode === "4" && claimActionable === 0 && claim.paid === 0) {
      actionableDenials += Math.max(0, claim.billed - claim.patientResponsibility);
      claimActionable += Math.max(0, claim.billed - claim.patientResponsibility);
    }
    if (claimActionable > 0 || claim.statusCode === "4") {
      actionableDenialCount += 1;
      payer.denials = roundMoney(payer.denials + (claimActionable || Math.max(0, claim.billed - claim.paid)));
    }
    payers.set(claim.payerName, payer);
  }

  const payerScorecard = [...payers.values()].map((payer) => ({
    ...payer,
    collectionRate: payer.billed ? roundMoney((payer.paid / payer.billed) * 100) : 0,
  }));

  const carcBreakdown = [...carcs.values()].sort((a, b) => b.amount - a.amount);
  const collectionRate = billed ? roundMoney((paid / billed) * 100) : 0;

  return {
    ok: true,
    payerName: parsed.payerName,
    payeeName: parsed.payeeName,
    paymentAmount: parsed.paymentAmount,
    paymentDate: parsed.paymentDate,
    traceNumber: parsed.traceNumber,
    claimCount: parsed.claims.length,
    billed: roundMoney(billed),
    paid: roundMoney(paid),
    collectionRate,
    contractualWriteOffs: roundMoney(contractualWriteOffs),
    actionableDenials: roundMoney(actionableDenials),
    actionableDenialCount,
    patientResponsibility: roundMoney(patientResponsibility),
    payerScorecard,
    carcBreakdown,
    claims: parsed.claims,
  };
}

export function analyze835(raw) {
  const parsed = parse835(raw);
  if (!parsed.ok) return parsed;
  return summarize835(parsed);
}

export function denialScorecardCsv(summary) {
  const rows = [
    ["CARC", "Group", "Code", "Count", "Amount", "Actionable", "Playbook slug"],
    ...summary.carcBreakdown.map((row) => [
      row.key,
      row.group,
      row.carc,
      String(row.count),
      row.amount.toFixed(2),
      isActionableAdjustment(row.group, row.carc) ? "yes" : "no",
      row.slug,
    ]),
  ];
  return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
}
