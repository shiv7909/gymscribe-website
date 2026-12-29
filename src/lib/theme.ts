/** What an owner can pick. "device" follows the phone or computer, and is what you get before choosing. */
export const THEMES = [["device", "Same as device"], ["light", "White"], ["dark", "Dark"]] as const;
export type Theme = (typeof THEMES)[number][0];

const KEY = "theme";
const LIGHT = "(prefers-color-scheme: light)";
const CHANGED = "themechange";

/**
 * Sets the colours before the first paint, so the wrong theme never flashes. It runs only on a full page load.
 * After that, ThemeSync keeps them right with applyTheme, which has the same rule.
 */
export const themeScript = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}
document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("${LIGHT}").matches?"light":"dark"})()`;

export function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : "device";
  } catch {
    return "device";
  }
}

export function applyTheme() {
  const theme = savedTheme();
  document.documentElement.dataset.theme = theme === "device" ? (matchMedia(LIGHT).matches ? "light" : "dark") : theme;
}

export function chooseTheme(theme: Theme) {
  try {
    if (theme === "device") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    return; // This browser doesn't let pages save anything.
  }
  dispatchEvent(new Event(CHANGED));
}

/** Calls back when the owner chooses, here or in another tab, and when the device switches. */
export function onThemeChange(callback: () => void) {
  const device = matchMedia(LIGHT);
  device.addEventListener("change", callback);
  addEventListener("storage", callback);
  addEventListener(CHANGED, callback);
  return () => {
    device.removeEventListener("change", callback);
    removeEventListener("storage", callback);
    removeEventListener(CHANGED, callback);
  };
}
