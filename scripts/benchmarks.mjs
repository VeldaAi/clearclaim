import path from "node:path";
import { loadVendorFiles, writeJson } from "./lib/load.mjs";

const MIN_COHORT = 5;

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function liveVerified(vendors) {
  return vendors.filter((vendor) => vendor.sample !== true && vendor.verified === true);
}

export function buildBenchmarks(vendors, generatedAt = new Date().toISOString()) {
  const live = liveVerified(vendors);
  const byLevel = {};

  for (const vendor of live) {
    for (const level of vendor.levels_of_care ?? []) {
      byLevel[level] ??= [];
      byLevel[level].push(vendor);
    }
  }

  const cohorts = [];
  const suppressed = [];

  for (const [level, members] of Object.entries(byLevel).sort(([a], [b]) => a.localeCompare(b))) {
    if (members.length < MIN_COHORT) {
      suppressed.push({
        level_of_care: level,
        n: members.length,
        reason: `Suppressed because n=${members.length} is below the publication threshold of ${MIN_COHORT}.`,
      });
      continue;
    }

    const percents = members
      .map((vendor) => vendor.pricing?.fee_percent_min)
      .filter((value) => typeof value === "number");
    const notice = members
      .map((vendor) => vendor.contract?.termination_notice_days)
      .filter((value) => typeof value === "number");

    cohorts.push({
      level_of_care: level,
      n: members.length,
      median_fee_percent_min: median(percents),
      median_termination_notice_days: median(notice),
      share_auto_renew: members.filter((vendor) => vendor.contract?.auto_renew).length / members.length,
    });
  }

  const published = cohorts.length > 0;
  return {
    generated_at: generatedAt,
    min_cohort_size: MIN_COHORT,
    live_verified_count: live.length,
    sample_count: vendors.filter((vendor) => vendor.sample === true).length,
    published,
    status: published
      ? "published"
      : live.length === 0
        ? vendors.some((vendor) => vendor.sample === true)
          ? "sample_only"
          : "unverified"
        : "insufficient_n",
    transparency_note:
      "Benchmarks publish only for cohorts with at least 5 live, verified, non-sample vendor profiles. Sample listings never enter the averages. Small cohorts stay hidden to avoid identifying a single company.",
    cohorts,
    suppressed,
  };
}

function main() {
  const vendors = loadVendorFiles().map((entry) => entry.data);
  const benchmarks = buildBenchmarks(vendors);
  writeJson("data/benchmarks.json", benchmarks);
  console.log(
    `Wrote data/benchmarks.json (${benchmarks.status}; live verified=${benchmarks.live_verified_count}; cohorts=${benchmarks.cohorts.length}).`
  );
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirect) main();
