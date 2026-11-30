/**
 * Theme preference. The inline script in BaseLayout applies the stored value before first
 * paint; this module changes it later (palette, terminal). "system" means nothing is stored.
 */
export type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";

export const themeStorageKey = "theme";

/** The theme a preference shows, given whether the system asks for dark. */
export function resolveTheme(
  preference: ThemePreference,
  systemDark: boolean,
): Theme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

/** Read a stored value; anything unknown counts as "system". */
export function parsePreference(value: string | null): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

/** Apply and remember a preference in the browser. Storage may be blocked; the page still switches. */
export function setThemePreference(preference: ThemePreference): Theme {
  try {
    if (preference === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, preference);
  } catch {
    // Private mode or blocked storage: the choice lasts until the next page load.
  }
  const theme = resolveTheme(
    preference,
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  document.documentElement.dataset.theme = theme;
  return theme;
}
