/** Only allows paths on this site, so a crafted link can't send people elsewhere. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/dashboard";
  try {
    const url = new URL(value, "http://internal");
    if (url.origin !== "http://internal") return "/dashboard";
    return url.pathname + url.search;
  } catch {
    return "/dashboard";
  }
}

/** Cookie with the page to open once a new gym is set up. */
export const AFTER_SETUP = "after_setup";
