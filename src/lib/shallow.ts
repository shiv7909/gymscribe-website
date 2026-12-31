/** Changes the address without asking the server. Pages that read it with useSearchParams change at once. */
export const goShallow = (href: string, { replace = false } = {}) =>
  window.history[replace ? "replaceState" : "pushState"](null, "", href);

/** True when only the part after "?" would change. */
export const samePage = (href: string) => new URL(href, window.location.href).pathname === window.location.pathname;
