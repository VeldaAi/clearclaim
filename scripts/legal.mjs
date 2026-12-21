import { SITE_BASE } from "./lib/site.mjs";
import { breadcrumbHtml, breadcrumbJsonLd, pageShell } from "./lib/html.mjs";

export const FAQ_ITEMS = [
  {
    q: "Is ClearClaim free for treatment centers and clinics?",
    a: "Yes. Clinics and treatment centers can search the directory, run Match, compare vendors, and use the free tools at no charge. You do not need an account.",
  },
  {
    q: "How does ClearClaim make money — do Featured Partners pay for higher Match scores?",
    a: "ClearClaim may sell a labeled Featured Partner listing for a flat monthly fee. Featured placement never changes Match scores, rank, or fit reasons. featured_boost stays 0. ClearClaim does not take a percentage of collections or a per-intro referral fee.",
  },
  {
    q: 'What\'s the difference between "Verified", "Vendor-Claimed", and "Not publicly disclosed"?',
    a: "Verified means ClearClaim checked the figure against source documents. Vendor-Claimed means the number or claim comes from the company and has not been independently checked yet. Not publicly disclosed means the vendor website did not publish that field, so ClearClaim does not guess.",
  },
  {
    q: "Is it safe to use the 835 ERA Payment-File Analyzer? Does my file get uploaded?",
    a: "The 835 ERA analyzer runs entirely in your browser. The remittance file is not uploaded to ClearClaim or any other server. Real 835 files can contain protected health information, so keep them on your device and never email them to ClearClaim.",
  },
  {
    q: "Should I include patient info (PHI) when requesting an intro?",
    a: "No. Never send patient names, dates of birth, member IDs, diagnoses, claim details, or medical records. Request Intro opens an email to jason@velda.ai for a business introduction only.",
  },
  {
    q: "What do VOB, UR, CARC, HCPCS, and 835 ERA mean in plain English?",
    a: "VOB is insurance verification: checking that a patient’s coverage is active and what it pays. UR is utilization review: the payer’s check that a level of care is medically necessary. CARC codes are denial reason codes on a remittance. HCPCS codes are billing procedure codes, including behavioral health H-codes. An 835 ERA is the payer remittance file that shows what was billed, paid, or denied.",
  },
  {
    q: "How do I claim or update my billing company's listing?",
    a: "Open For Billing Companies and use Claim your listing, or email jason@velda.ai. You can also apply with the public vendor form. Do not put private contact details or patient information in a public GitHub issue.",
  },
  {
    q: "How does the $499/mo Featured Partner listing work?",
    a: "Featured Partner is a flat $499 monthly listing. It adds a clearly labeled badge and a place in the Featured Partners strip. It does not buy a higher Match score. Email jason@velda.ai to start or cancel.",
  },
  {
    q: 'Why are some companies\' fees marked "Not publicly disclosed"?',
    a: "ClearClaim only publishes pricing that appears on the vendor’s public website or that the vendor later verifies. If a company does not publish a rate, the directory says Not publicly disclosed instead of inventing a number.",
  },
  {
    q: "How often is the directory updated?",
    a: "Listings are updated when public vendor websites change or when a company claims and verifies its profile. Featured Partner listings include a quarterly profile refresh. Each vendor page shows the source links used for that profile.",
  },
  {
    q: "How do I request an intro to a billing company?",
    a: "Open a vendor profile and choose Request Intro. That opens an email to jason@velda.ai with the company name filled in. Keep the note to facility operations only, with no patient information.",
  },
  {
    q: "Are the free tools legal, medical, or billing advice?",
    a: "No. The directory, Match scores, contract grader, calculators, and code notes are educational comparison aids. They are not legal, medical, HIPAA-compliance, or billing advice. Confirm payer rules, contracts, and official code text with qualified advisors.",
  },
];

function writePage(writeSite, rel, html) {
  writeSite(rel, html);
}

export function generateLegalPages(writeSite) {
  writePage(
    writeSite,
    "privacy.html",
    pageShell({
      title: "Privacy Policy · ClearClaim",
      description:
        "ClearClaim privacy policy: no PHI collected, browser-only tools, no ad trackers, and how email to jason@velda.ai is handled.",
      canonicalPath: "/privacy.html",
      body: `${breadcrumbHtml(".", [
        { label: "Directory", href: "index.html" },
        { label: "Privacy Policy", href: "privacy.html" },
      ])}
      <article class="legal-copy">
        <p class="eyebrow">Legal</p>
        <h1>Privacy Policy</h1>
        <p class="lede">ClearClaim is operated by Velda AI. This policy explains what the static website does with information. Effective December 20, 2026. Contact: <a href="mailto:jason@velda.ai">jason@velda.ai</a>.</p>
        <h2>No PHI collected</h2>
        <p>ClearClaim never asks for protected health information. Do not send patient names, dates of birth, member IDs, diagnoses, claim-level details, or medical records through this site, GitHub forms, or email.</p>
        <h2>Browser-only local processing</h2>
        <p>The 835 ERA analyzer, revenue leakage calculator, HCPCS revenue estimator, contract grader, and RFP generator run in your browser. Files and form inputs from those tools are not uploaded to a ClearClaim server. Saved denial-code favorites and contract-grader answers stay in your own browser <code>localStorage</code>.</p>
        <h2>What the website does not do</h2>
        <p>ClearClaim does not use third-party advertising trackers and does not sell personal information. The site is a static GitHub Pages website. There is no login, no application database, and no server-side form handler.</p>
        <h2>Hosting logs</h2>
        <p>GitHub Pages may process standard technical logs such as IP address, browser type, and requested URL to deliver the site. That hosting is outside ClearClaim’s application code. ClearClaim does not add analytics or advertising cookies.</p>
        <h2>Email to jason@velda.ai</h2>
        <p>If you email <a href="mailto:jason@velda.ai">jason@velda.ai</a> to request an intro, claim a listing, verify a review, or ask a question, Velda AI uses that message to respond. Do not include PHI. Public GitHub issues are public; do not put private contact details there.</p>
        <h2>Directory sources</h2>
        <p>Vendor profiles are compiled from public vendor websites and later verification. Those public business facts are not patient data.</p>
        <h2>Changes</h2>
        <p>If this policy changes, the updated text will be posted on this page with a new effective date.</p>
        <p>Questions: <a href="mailto:jason@velda.ai">jason@velda.ai</a>.</p>
      </article>`,
      jsonLd: [
        breadcrumbJsonLd([
          { label: "Directory", item: `${SITE_BASE}/index.html` },
          { label: "Privacy Policy", item: `${SITE_BASE}/privacy.html` },
        ]),
      ],
    })
  );

  writePage(
    writeSite,
    "terms.html",
    pageShell({
      title: "Terms of Service · ClearClaim",
      description:
        "ClearClaim terms: informational directory and educational tools only, Featured Partner disclosure, no PHI, and open-data attributions.",
      canonicalPath: "/terms.html",
      body: `${breadcrumbHtml(".", [
        { label: "Directory", href: "index.html" },
        { label: "Terms of Service", href: "terms.html" },
      ])}
      <article class="legal-copy">
        <p class="eyebrow">Legal</p>
        <h1>Terms of Service</h1>
        <p class="lede">These terms cover use of ClearClaim, operated by Velda AI. Effective December 20, 2026. Contact: <a href="mailto:jason@velda.ai">jason@velda.ai</a>.</p>
        <h2>Informational directory and educational tools</h2>
        <p>ClearClaim is an independent comparison directory and a set of educational tools. It is not legal, medical, HIPAA-compliance, or billing advice. Match scores, contract grades, leakage estimates, and code notes are planning aids. Confirm decisions with qualified advisors, payers, and counsel.</p>
        <h2>Vendor information accuracy</h2>
        <p>Listings are built from public vendor websites unless a later review says otherwise. Fields are labeled <strong>Verified</strong>, <strong>Vendor-Claimed</strong>, or <strong>Not publicly disclosed</strong>. Vendor-Claimed figures have not been independently checked. Missing public data is shown as Not publicly disclosed rather than estimated.</p>
        <h2>Featured Partner disclosure</h2>
        <p>A Featured Partner listing is a flat monthly fee only. It is labeled on the directory, profile, compare table, and Match results. Featured status never alters Match scores. ClearClaim does not charge percentage-of-collections commissions or referral kickbacks for intros.</p>
        <h2>No PHI</h2>
        <p>You may not submit protected health information. Do not upload, paste, or email patient names, dates of birth, member IDs, diagnoses, remittance files with patient data, or medical records to ClearClaim.</p>
        <h2>Intellectual property and open-data attributions</h2>
        <p>ClearClaim’s original writing, layout, and tool logic belong to Velda AI unless noted. HCPCS Level II descriptors come from the CMS HCPCS public-use file. Denial-code pages use original ClearClaim plain-English CARC guides and link to the official X12 list at <a href="https://x12.org/codes/claim-adjustment-reason-codes" rel="noopener noreferrer">x12.org</a>. CPT descriptors are omitted.</p>
        <h2>Acceptable use</h2>
        <p>Use the site to compare billing companies and run the educational tools. Do not scrape the site in a way that degrades GitHub Pages, misrepresent a listing, or use ClearClaim to collect patient data.</p>
        <h2>Limitation of liability</h2>
        <p>The site is provided as-is. Velda AI is not liable for vendor performance, payer decisions, contract outcomes, or losses from relying on directory fields, estimates, or tool output. To the extent allowed by law, liability is limited to the amount you paid ClearClaim in the prior three months, which is zero for clinic users.</p>
        <h2>Contact</h2>
        <p>Questions about these terms: <a href="mailto:jason@velda.ai">jason@velda.ai</a>.</p>
      </article>`,
      jsonLd: [
        breadcrumbJsonLd([
          { label: "Directory", item: `${SITE_BASE}/index.html` },
          { label: "Terms of Service", item: `${SITE_BASE}/terms.html` },
        ]),
      ],
    })
  );

  const faqHtml = FAQ_ITEMS.map(
    (item) => `<details class="faq-item">
          <summary>${item.q}</summary>
          <p>${item.a}</p>
        </details>`
  ).join("\n        ");

  writePage(
    writeSite,
    "faq.html",
    pageShell({
      title: "FAQ · ClearClaim",
      description:
        "Plain-English answers for clinics and billing companies about ClearClaim pricing, verification, PHI, free tools, and Featured Partner listings.",
      canonicalPath: "/faq.html",
      mainClass: "wrap prose",
      body: `${breadcrumbHtml(".", [
        { label: "Directory", href: "index.html" },
        { label: "FAQ", href: "faq.html" },
      ])}
      <p class="eyebrow">Help</p>
      <h1>Frequently asked questions</h1>
      <p class="lede">Short answers for clinic operators and billing companies. Open a question to read more. No patient information is needed to use ClearClaim.</p>
      <div class="faq-list">
        ${faqHtml}
      </div>
      <p>Still need help? Email <a href="mailto:jason@velda.ai">jason@velda.ai</a> or read the <a href="./methodology.html">methodology</a>, <a href="./privacy.html">privacy policy</a>, and <a href="./terms.html">terms of service</a>.</p>`,
      jsonLd: [
        breadcrumbJsonLd([
          { label: "Directory", item: `${SITE_BASE}/index.html` },
          { label: "FAQ", item: `${SITE_BASE}/faq.html` },
        ]),
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ_ITEMS.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        },
      ],
    })
  );
}
