import { describe, expect, it } from "vitest";
import { parsePreference, resolveTheme } from "../../src/lib/theme";

describe("theme", () => {
  it("follows the system only when no theme is chosen", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("treats an unknown stored value as the system theme", () => {
    expect(parsePreference("dark")).toBe("dark");
    expect(parsePreference(null)).toBe("system");
    expect(parsePreference("blue")).toBe("system");
  });
});
