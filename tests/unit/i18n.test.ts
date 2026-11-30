import { describe, expect, it } from "vitest";
import { defaultLocale, locales, t, ui } from "../../src/i18n/ui";
import {
  formatDateRange,
  formatMonthYear,
  localeStaticPaths,
  localeOfPath,
  localizePath,
  switchLocalePath,
} from "../../src/i18n/utils";
import { intlLocale } from "../../src/i18n/intl";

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
    expect(t("en", "status.open")).toBe("Open to internships and junior roles");
    expect(t("bs", "status.open")).toBe("Otvoren za praksu i junior poziciju");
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

describe("localizePath", () => {
  it("keeps English paths unprefixed and ends them with a slash", () => {
    expect(localizePath("en", "/")).toBe("/");
    expect(localizePath("en", "/projects")).toBe("/projects/");
    expect(localizePath("en", "projects/slotbook/")).toBe(
      "/projects/slotbook/",
    );
  });

  it("puts Bosnian paths under /bs/", () => {
    expect(localizePath("bs", "/")).toBe("/bs/");
    expect(localizePath("bs", "/projects/slotbook")).toBe(
      "/bs/projects/slotbook/",
    );
  });
});

describe("localeOfPath", () => {
  it("reads the locale from the prefix", () => {
    expect(localeOfPath("/")).toBe("en");
    expect(localeOfPath("/projects/")).toBe("en");
    expect(localeOfPath("/bs/")).toBe("bs");
    expect(localeOfPath("/bs/cv/")).toBe("bs");
    expect(localeOfPath("/bsx/")).toBe("en");
  });
});

describe("switchLocalePath", () => {
  it("keeps the page when switching to Bosnian", () => {
    expect(switchLocalePath("/", "bs")).toBe("/bs/");
    expect(switchLocalePath("/projects/slotbook/", "bs")).toBe(
      "/bs/projects/slotbook/",
    );
  });

  it("keeps the page when switching to English", () => {
    expect(switchLocalePath("/bs/", "en")).toBe("/");
    expect(switchLocalePath("/bs/cv/", "en")).toBe("/cv/");
  });

  it("returns the same page for the current locale", () => {
    expect(switchLocalePath("/about/", "en")).toBe("/about/");
    expect(switchLocalePath("/bs/about", "bs")).toBe("/bs/about/");
  });

  it("only treats a whole first segment as a locale prefix", () => {
    expect(switchLocalePath("/bsx/", "en")).toBe("/bsx/");
  });
});

describe("formatDateRange", () => {
  const nov10 = new Date("2026-11-10");
  const nov28 = new Date("2026-11-28");
  const oct31 = new Date("2026-10-31");

  it("writes the month once when the range stays inside it", () => {
    expect(formatDateRange("en", nov10, nov28)).toBe("10–28 November 2026");
    expect(formatDateRange("bs", nov10, nov28)).toBe("10–28. novembra 2026.");
  });

  it("names both months when the range crosses one", () => {
    expect(formatDateRange("en", oct31, nov28)).toBe(
      "31 October – 28 November 2026",
    );
    expect(formatDateRange("bs", oct31, nov28)).toBe(
      "31. oktobra – 28. novembra 2026.",
    );
  });

  it("names both years when the range crosses one", () => {
    expect(
      formatDateRange("bs", new Date("2026-12-20"), new Date("2027-01-05")),
    ).toBe("20. decembra 2026. – 5. januara 2027.");
  });
});

describe("formatMonthYear", () => {
  it("uses the nominative month in Bosnian", () => {
    const date = new Date("2026-11-29");
    expect(formatMonthYear("en", date)).toBe("November 2026");
    expect(formatMonthYear("bs", date)).toBe("novembar 2026.");
  });
});

describe("intlLocale", () => {
  it("formats Bosnian with Croatian data and leaves English alone", () => {
    expect(intlLocale("bs")).toBe("hr");
    expect(intlLocale("en")).toBe("en");
  });
});
