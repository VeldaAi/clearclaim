import { featuredCheckoutHref } from "./config.js";

function vendorSlug() {
  return new URLSearchParams(window.location.search).get("vendor") || "";
}

function init() {
  const href = featuredCheckoutHref();
  document.querySelectorAll("[data-featured-checkout]").forEach((link) => {
    link.setAttribute("href", href);
  });

  const slug = vendorSlug();
  const claim = document.getElementById("claim-note");
  if (slug && claim) {
    claim.hidden = false;
    claim.textContent = `You opened this page from the ${slug} listing. Use the claim form or email and name that company. Do not include patient information.`;
  }

  const claimLink = document.getElementById("claim-mailto");
  if (claimLink) {
    const subject = encodeURIComponent(`ClearClaim listing claim${slug ? `: ${slug}` : ""}`);
    const body = encodeURIComponent(
      [
        "Hello ClearClaim,",
        "",
        `I want to claim or update a listing${slug ? ` for ${slug}` : ""}.`,
        "Company name:",
        "Website:",
        "EMRs:",
        "Levels of care:",
        "Pricing transparency notes:",
        "",
        "I will not include patient information.",
      ].join("\n")
    );
    claimLink.setAttribute("href", `mailto:jason@velda.ai?subject=${subject}&body=${body}`);
  }
}

init();
