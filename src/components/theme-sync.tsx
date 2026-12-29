"use client";

import { useLayoutEffect } from "react";
import { applyTheme, onThemeChange, themeScript } from "@/lib/theme";

/** Keeps the page in the chosen theme, also when React builds the page again without a full load. */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme();
    return onThemeChange(applyTheme);
  }, []);
  return null;
}

/** Browsers only run a script that came with the page, so in the browser this is marked as plain text. */
export const ThemeScript = () => (
  <script
    type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    suppressHydrationWarning
    dangerouslySetInnerHTML={{ __html: themeScript }}
  />
);
