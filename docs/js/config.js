/** Live Stripe Payment Link for Featured Partner. Leave empty until Jason approves creating the $499/mo link. */
export const FEATURED_CHECKOUT_URL = "";

export const FEATURED_MAILTO =
  "mailto:jason@velda.ai?subject=ClearClaim%20Featured%20Partner&body=" +
  encodeURIComponent(
    [
      "Hello ClearClaim,",
      "",
      "I would like to discuss a Featured Partner listing.",
      "Company name:",
      "Website:",
      "Primary contact name:",
      "",
      "I understand Featured Partner is a flat $499/month fee, is labeled on the directory, and never changes match scores.",
      "I will not include patient information in this email.",
    ].join("\n")
  );

export function featuredCheckoutHref() {
  const url = String(FEATURED_CHECKOUT_URL || "").trim();
  return url || FEATURED_MAILTO;
}
