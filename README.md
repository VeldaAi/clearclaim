# ClearClaim

Independent comparison and matching directory for behavioral health billing companies.

**Tagline:** Compare billing partners with confidence.

ClearClaim is a static GitHub Pages site. Vendor profiles live in YAML, compile to JSON, and render with plain HTML, CSS, and vanilla JavaScript. There is no application server and no third-party database.

## Local setup

```bash
npm install
npm run validate
npm run build
npm test
python3 -m http.server 4173 --directory site
```

Open `http://localhost:4173`. The same files are mirrored in `/docs` so GitHub Pages can publish from `main` `/docs`. Static vendor profiles are generated at `/vendors/<slug>.html`. Old `vendor.html?slug=` links redirect there.

The live site is `https://clearclaim.velda.ai`. `docs/CNAME` contains `clearclaim.velda.ai`, and `npm run build` rewrites that file so a clean `/docs` publish keeps the custom domain. Canonical URLs, the sitemap, robots.txt, the newsletter feed, and `llms.txt` all use `https://clearclaim.velda.ai`.

## Owner guide

### Approve a vendor pull request

1. A company applies with the **Vendor application** issue form, or a contributor opens a PR that adds `data/vendors/<slug>.yml`.
2. Confirm the YAML matches `data/schema.json`. Run `npm run validate`.
3. Keep `sample: false` only for a real company. If a sample profile is added later, mark it `sample: true`.
4. Merge the PR, then run `npm run build` so `site/data/vendors.json` and `docs/data/vendors.json` update.
5. Commit the built JSON if GitHub Pages is serving `/docs` without waiting for Actions.

### Verify fields

1. Leave metrics as `source: vendor_claimed` and `verified: false` until you have checked source documents.
2. After a private check, set `verified: true`, `source: verified`, `verified_by`, and `verified_date` (`YYYY-MM-DD`).
3. Set the vendor-level `verified: true` only when the profile as a whole has been reviewed.
4. Run `npm run validate` again. Verified metrics without `verified_by` and `verified_date` fail validation.

### Verify facility reviews privately

1. Public **Facility review** issues must not contain a private email or phone number.
2. Email the reviewer at a private address you already have, or ask them to write to `jason@velda.ai`.
3. After you confirm they are a facility operator, set that review's `verified: true`, `verified_by`, and `verified_date`.
4. Never ask anyone to paste patient information or private contact details into a public issue.

### Toggle Featured Partner

1. Set `tier: featured` in the vendor YAML.
2. The site shows a **Featured Partner** badge on the directory, profile, compare table, and match results.
3. Do not change `featured_boost`. It must stay `0`. Paid placement never boosts match scores.
4. Read `COMPLIANCE.md` before offering any commission, percent-of-collections, or per-lead fee.
5. Featured Partner checkout uses `FEATURED_CHECKOUT_URL` in `site/js/config.js`. Leave it empty to fall back to a prefilled email until a Stripe Payment Link is approved.

### Publish a newsletter post

1. Add a Markdown file in `/newsletter` with `title`, `date`, `slug`, and `summary` front matter.
2. Run `npm run build`.
3. The build writes `site/newsletter/<slug>.html`, `site/newsletter/index.html`, and `site/feed.xml`, then mirrors them into `/docs`.

## Test checklist

- [ ] `npm run validate` passes on the vendor YAML
- [ ] `npm run build` writes `/site/data/vendors.json` and `/docs/data/vendors.json`
- [ ] `npm run build` preserves `docs/CNAME` as `clearclaim.velda.ai`
- [ ] Sitemap, robots.txt, feed.xml, and canonical URLs use `https://clearclaim.velda.ai`
- [ ] `npm test` covers schema pass/fail, YAML→JSON, deterministic matching, benchmark `n >= 5` suppression, and page integrity
- [ ] Directory search and filters work, including the verified-only toggle
- [ ] Undisclosed pricing, contract, location, and metric fields render as “Not publicly disclosed”
- [ ] Match results ignore Featured status
- [ ] Benchmarks page shows the unverified / insufficient-n state
- [ ] Request Intro opens mail to `jason@velda.ai` with a no-PHI warning
- [ ] Every page shows the compliance footer
- [ ] Privacy, Terms, and FAQ pages are generated into `site/` and `docs/`
- [ ] Sitemap and `llms.txt` include `/privacy.html`, `/terms.html`, and `/faq.html`

## Honest limits of the static architecture

- There is no login, private dashboard, or server-side form handler. Intros and verification happen by email.
- GitHub Issues are public. That is why review forms never ask for private contact details.
- Search, matching, and the calculator run in the browser from compiled JSON.
- Benchmarks stay empty until five live verified vendors exist in a cohort.
- GitHub Pages cannot hide unpublished YAML. Do not commit secrets or PHI.
- The directory lists 35 real behavioral health billing companies sourced from public vendor websites. Metrics and pricing not published on those sites are marked “Not publicly disclosed” until vendor-verified.

## Repository map

- `/data/vendors/*.yml` — vendor profiles
- `/data/schema.json` — JSON Schema
- `/data/scoring.json` — public match weights
- `/data/benchmarks.json` — generated anonymized benchmarks
- `/scripts` — validate, build, benchmarks, newsletter, tests
- `/data/denial-codes.json` — original behavioral health denial-code playbooks
- `/data/hcpcs-bh.json` — CMS HCPCS Level II behavioral health codes
- `/site` — source static site
- `/docs` — GitHub Pages output
- `/site/privacy.html`, `/site/terms.html`, `/site/faq.html` — generated legal and help pages, including generated vendor, tool, and landing pages
