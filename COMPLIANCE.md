# ClearClaim compliance notes

ClearClaim is an independent comparison directory for behavioral health billing companies. It is not a clinic, billing company, law firm, or patient-referral service.

This document is an operating note for the repository owner. It is not legal advice.

## Default monetization

The default paid product is a **flat-fee Featured directory listing**.

- Featured placement is labeled with a non-removable `Featured Partner` badge.
- Featured placement never boosts organic match scores. `featured_boost` in `data/scoring.json` is `0`.
- Sample listings may demonstrate the badge. Live Featured listings should be verified before the badge is sold.

A flat listing fee that does not vary with collections, patient volume, or successful placements is the intended model.

## Referral fees need attorney review first

Do **not** launch any of the following without written review by a Florida healthcare attorney:

- Commission on collections
- Percentage-of-collections referral fees
- Per-lead or per-intro fees paid by a billing company
- Any payment that rises when a facility signs, stays, or collects more

Those models can implicate:

- The federal **Anti-Kickback Statute** (42 U.S.C. § 1320a-7b), which can reach remuneration intended to induce referrals of federal health care program business
- The **Florida Patient Brokering Act** (Fla. Stat. § 817.505), which restricts commissions or kickbacks for patient referrals
- Florida **fee-splitting** rules that apply to licensed professionals and facilities

Until that written review exists, keep monetization limited to clearly labeled flat-fee Featured listings and ordinary advertising that does not pay for referrals.

## Privacy and PHI

- The site never asks for patient names, dates of birth, member IDs, diagnoses, or claim-level details.
- GitHub Issues on a public repository are public. Review forms must not request private emails or phone numbers.
- Facility reviewers are verified privately by email at `jason@velda.ai` before `verified: true` is set.
- Request Intro uses `mailto:jason@velda.ai` and warns operators not to include patient data.

## Benchmarks

Published benchmarks use only live, verified, non-sample profiles. A cohort with fewer than five vendors stays suppressed.

## Advice disclaimer

Every page states: ClearClaim is an independent comparison service, not legal, medical, or financial advice. Do not submit patient information.
