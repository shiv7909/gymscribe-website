"use client";

import { useSyncExternalStore } from "react";
import { chooseTheme, onThemeChange, savedTheme, THEMES } from "@/lib/theme";

/** White, dark, or whatever the device uses. Kept in this browser only. */
export function ThemeChoice() {
  const theme = useSyncExternalStore(onThemeChange, savedTheme, () => "device");
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-normal text-muted">Colours on this device</legend>
      <div className="flex flex-wrap gap-2">
        {THEMES.map(([value, label]) => (
          <label
            key={value}
            className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-sm font-normal text-ink transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:font-bold has-checked:text-page has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-link"
          >
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => chooseTheme(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
