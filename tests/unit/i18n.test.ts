import { describe, expect, it } from "vitest";
import { defaultLocale, locales, t, ui } from "../../src/i18n/ui";
import { localeStaticPaths } from "../../src/i18n/utils";

describe("ui strings", () => {
  it("defines the same non-empty keys for every locale", () => {
    const enKeys = Object.keys(ui.en).sort();
    for (const locale of locales) {
      expect(Object.keys(ui[locale]).sort()).toEqual(enKeys);
      for (const value of Object.values(ui[locale])) {
        expect(value.trim()).not.toBe("");
      }
    }
  });

  it("returns the string for the requested locale", () => {
    expect(t("en", "status.open")).toBe("Open to internships");
    expect(t("bs", "status.open")).toBe("Otvoren za praksu");
  });
});

describe("localeStaticPaths", () => {
  it("serves the default locale without a prefix and others under their code", () => {
    const paths = localeStaticPaths();
    expect(paths).toHaveLength(locales.length);
    expect(paths).toContainEqual({
      params: { lang: undefined },
      props: { locale: defaultLocale },
    });
    expect(paths).toContainEqual({
      params: { lang: "bs" },
      props: { locale: "bs" },
    });
  });
});
