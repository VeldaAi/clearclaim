import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { ROOT, loadVendorFiles, readJson } from "./lib/load.mjs";

const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat("uri", {
  type: "string",
  validate: (value) => /^https?:\/\/[^\s]+$/i.test(value),
});

let compiledValidate = null;

export function validateVendors(vendors, schema = readJson("data/schema.json")) {
  if (!compiledValidate) compiledValidate = ajv.compile(schema);
  const validate = compiledValidate;
  const errors = [];
  const slugs = new Set();

  for (const vendor of vendors) {
    const record = vendor.data ?? vendor;
    const label = vendor.file ?? record.slug ?? "unknown";
    const ok = validate(record);
    if (!ok) {
      for (const err of validate.errors ?? []) {
        errors.push(`${label}: ${err.instancePath || "/"} ${err.message}`);
      }
    }
    if (record?.slug) {
      if (slugs.has(record.slug)) errors.push(`${label}: duplicate slug ${record.slug}`);
      slugs.add(record.slug);
    }
    if (record?.monthly_claim_volume && record.monthly_claim_volume.max < record.monthly_claim_volume.min) {
      errors.push(`${label}: monthly_claim_volume.max must be >= min`);
    }
    if (record?.tier === "featured" && record?.sample !== true && record?.verified !== true) {
      errors.push(`${label}: live featured vendors must be verified`);
    }
    if (record?.metrics) {
      for (const [key, metric] of Object.entries(record.metrics)) {
        if (metric?.verified === true) {
          if (metric.source !== "verified" || !metric.verified_by || !metric.verified_date) {
            errors.push(`${label}: verified metric ${key} needs source, verified_by, and verified_date`);
          }
        }
        if (metric?.verified === false && metric.source === "verified") {
          errors.push(`${label}: metric ${key} cannot use source verified while verified is false`);
        }
      }
    }
    if (Array.isArray(record?.reviews)) {
      for (const review of record.reviews) {
        if (review.verified === true && (!review.verified_by || !review.verified_date)) {
          errors.push(`${label}: verified review ${review.id} needs verified_by and verified_date`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export function validateScoring(scoring = readJson("data/scoring.json")) {
  const errors = [];
  const weights = scoring.weights ?? {};
  const keys = ["level_of_care", "facility_size", "payer_mix", "billing_model", "emr", "pain_points"];
  let sum = 0;
  for (const key of keys) {
    if (typeof weights[key] !== "number") errors.push(`scoring.json missing weight ${key}`);
    else sum += weights[key];
  }
  if (sum !== 100) errors.push(`scoring weights must sum to 100, got ${sum}`);
  if (scoring.featured_boost !== 0) errors.push("featured_boost must be 0 so paid placement never changes match scores");
  if (!scoring.templates?.reasons || !scoring.templates?.drawbacks) {
    errors.push("scoring.json must include reason and drawback templates");
  }
  return { ok: errors.length === 0, errors };
}

function main() {
  const vendors = loadVendorFiles();
  if (vendors.length === 0) {
    console.error("No vendor YAML files found in data/vendors");
    process.exit(1);
  }

  const vendorResult = validateVendors(vendors);
  const scoringResult = validateScoring();
  const schemaExists = fs.existsSync(path.join(ROOT, "data/schema.json"));
  const errors = [...vendorResult.errors, ...scoringResult.errors];
  if (!schemaExists) errors.push("data/schema.json is missing");

  const samples = vendors.filter((v) => v.data?.sample === true).length;
  const featured = vendors.filter((v) => v.data?.tier === "featured").length;
  if (samples < 5) errors.push("Need at least 5 sample vendor profiles");
  if (featured < 1) errors.push("Need at least 1 featured vendor to demonstrate the Featured Partner badge");

  if (errors.length) {
    console.error("Validation failed:");
    for (const error of errors) console.error(` - ${error}`);
    process.exit(1);
  }

  console.log(`Validated ${vendors.length} vendor profiles, schema, and scoring config.`);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirect) main();
