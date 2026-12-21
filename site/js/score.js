export function labelFor(scoring, group, key) {
  return scoring?.labels?.[group]?.[key] ?? key;
}

function rangesOverlap(aMin, aMax, bMin, bMax) {
  return aMin <= bMax && bMin <= aMax;
}

function unique(list) {
  return [...new Set((list ?? []).filter(Boolean))];
}

function asList(value) {
  return Array.isArray(value) ? value : [];
}

function hasItems(value) {
  return asList(value).length > 0;
}

function volumeBounds(volume) {
  if (!volume || typeof volume !== "object") return null;
  if (typeof volume.min !== "number" || typeof volume.max !== "number") return null;
  return volume;
}

function neutral(weight) {
  return Math.round((weight / 2) * 100) / 100;
}

export function scoreVendor(vendor, answers, scoring) {
  const weights = scoring.weights;
  const reasons = [];
  const drawbacks = [];
  const parts = {};

  const level = answers.level_of_care;
  const levels = asList(vendor.levels_of_care);
  if (!hasItems(levels)) {
    parts.level_of_care = neutral(weights.level_of_care);
  } else {
    const levelHit = levels.includes(level);
    parts.level_of_care = levelHit ? weights.level_of_care : 0;
    if (levelHit) {
      reasons.push(scoring.templates.reasons.level_of_care.replace("{level}", labelFor(scoring, "level_of_care", level)));
    } else {
      drawbacks.push(scoring.templates.drawbacks.level_of_care.replace("{level}", labelFor(scoring, "level_of_care", level)));
    }
  }

  const sizes = asList(vendor.facility_sizes);
  const sizeKnown = hasItems(sizes);
  const sizeHit = sizeKnown && sizes.includes(answers.facility_size);
  const band = scoring.volume_bands[answers.monthly_volume] ?? { min: 0, max: 100000 };
  const volume = volumeBounds(vendor.monthly_claim_volume);
  const volumeKnown = Boolean(volume);
  const volumeHit = volumeKnown && rangesOverlap(volume.min, volume.max, band.min, band.max);
  const sizePart = sizeKnown ? (sizeHit ? 0.6 : 0) : 0.3;
  const volumePart = volumeKnown ? (volumeHit ? 0.4 : 0) : 0.2;
  parts.facility_size = Math.round(weights.facility_size * (sizePart + volumePart) * 100) / 100;
  const sizeLabel = labelFor(scoring, "facility_size", answers.facility_size);
  if (sizeKnown || volumeKnown) {
    if ((sizeKnown ? sizeHit : true) && (volumeKnown ? volumeHit : true) && (sizeHit || volumeHit)) {
      reasons.push(scoring.templates.reasons.facility_size.replace("{size}", sizeLabel));
    } else if ((sizeKnown && !sizeHit) || (volumeKnown && !volumeHit)) {
      drawbacks.push(scoring.templates.drawbacks.facility_size.replace("{size}", sizeLabel));
    }
  }

  const selectedPayers = unique(answers.payer_mix ?? []);
  const supportedPayers = asList(vendor.payer_mix_supported);
  if (!hasItems(supportedPayers)) {
    parts.payer_mix = neutral(weights.payer_mix);
  } else {
    const payerHits = selectedPayers.filter((payer) => supportedPayers.includes(payer));
    const payerRatio = selectedPayers.length ? payerHits.length / selectedPayers.length : 0;
    parts.payer_mix = Math.round(weights.payer_mix * payerRatio * 100) / 100;
    const payerText = selectedPayers.map((payer) => labelFor(scoring, "payer_mix", payer)).join(", ");
    if (payerRatio === 1) {
      reasons.push(scoring.templates.reasons.payer_mix.replace("{payers}", payerText));
    } else {
      drawbacks.push(scoring.templates.drawbacks.payer_mix.replace("{payers}", payerText));
    }
  }

  const model = vendor.pricing?.model ?? null;
  if (model == null) {
    parts.billing_model = neutral(weights.billing_model);
  } else {
    const modelHit = model === answers.billing_model;
    parts.billing_model = modelHit ? weights.billing_model : 0;
    const modelLabel = labelFor(scoring, "billing_model", answers.billing_model);
    if (modelHit) {
      reasons.push(scoring.templates.reasons.billing_model.replace("{model}", modelLabel));
    } else {
      drawbacks.push(scoring.templates.drawbacks.billing_model.replace("{model}", modelLabel));
    }
  }

  const emrs = asList(vendor.emrs);
  if (!hasItems(emrs)) {
    parts.emr = neutral(weights.emr);
  } else {
    const emrHit = emrs.includes(answers.emr);
    parts.emr = emrHit ? weights.emr : 0;
    const emrLabel = labelFor(scoring, "emr", answers.emr);
    if (emrHit) {
      reasons.push(scoring.templates.reasons.emr.replace("{emr}", emrLabel));
    } else {
      drawbacks.push(scoring.templates.drawbacks.emr.replace("{emr}", emrLabel));
    }
  }

  const pains = unique(answers.pain_points ?? []).slice(0, 2);
  const addressed = asList(vendor.pain_points_addressed);
  if (!hasItems(addressed)) {
    parts.pain_points = neutral(weights.pain_points);
  } else {
    const painHits = pains.filter((pain) => addressed.includes(pain));
    const painRatio = pains.length ? painHits.length / pains.length : 0;
    parts.pain_points = Math.round(weights.pain_points * painRatio * 100) / 100;
    for (const pain of pains) {
      const painLabel = labelFor(scoring, "pain_points", pain);
      if (addressed.includes(pain)) {
        reasons.push(scoring.templates.reasons.pain_points.replace("{pain}", painLabel).replace(" ,", ","));
      } else {
        drawbacks.push(scoring.templates.drawbacks.pain_points.replace("{pain}", painLabel));
      }
    }
  }

  const score = Math.round(Object.values(parts).reduce((sum, value) => sum + value, 0) * 100) / 100;
  return {
    slug: vendor.slug,
    name: vendor.name,
    score,
    parts,
    reasons,
    drawbacks,
    featured: vendor.tier === "featured",
    sample: vendor.sample === true,
  };
}

export function rankMatches(vendors, answers, scoring) {
  const ranked = vendors
    .map((vendor) => scoreVendor(vendor, answers, scoring))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const max = scoring.max_matches ?? 5;
  const min = scoring.min_matches ?? 3;
  const positive = ranked.filter((row) => row.score > 0);
  const take = Math.min(max, Math.max(min, positive.length), ranked.length);
  return ranked.slice(0, take);
}

export function featuredBoostIsZero(scoring) {
  return Number(scoring.featured_boost) === 0;
}
