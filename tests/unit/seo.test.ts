import { describe, expect, it } from "vitest";
import { links } from "../../src/data/links";
import {
  alternatesFor,
  ogImagePath,
  ogTemplatePath,
  personJsonLd,
  requireSite,
  serializeJsonLd,
  sitemapXml,
} from "../../src/lib/seo";

const site = new URL("https://eminahbabovic.com");

describe("alternatesFor", () => {
  it("lists every locale and x-default for the same page", () => {
    expect(alternatesFor("/bs/projects/slotbook/", site)).toEqual([
      { hreflang: "en", href: "https://eminahbabovic.com/projects/slotbook/" },
      {
        hreflang: "bs",
        href: "https://eminahbabovic.com/bs/projects/slotbook/",
      },
      {
        hreflang: "x-default",
        href: "https://eminahbabovic.com/projects/slotbook/",
      },
    ]);
  });
});

describe("personJsonLd", () => {
  it("links the profiles and points at the home page in that language", () => {
    const person = personJsonLd("bs", site);
    expect(person["@type"]).toBe("Person");
    expect(person.url).toBe("https://eminahbabovic.com/bs/");
    expect(person.sameAs).toContain(links.github);
    expect(person.sameAs).not.toContain(null);
  });
});

describe("serializeJsonLd", () => {
  it("cannot close the script tag it lives in", () => {
    expect(serializeJsonLd({ name: "</script>" })).not.toContain("</");
  });
});

describe("sitemapXml", () => {
  const xml = sitemapXml(site, [{ path: "/" }, { path: "/about/" }]);

  it("has one entry per page and locale", () => {
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([
      "https://eminahbabovic.com/",
      "https://eminahbabovic.com/bs/",
      "https://eminahbabovic.com/about/",
      "https://eminahbabovic.com/bs/about/",
    ]);
  });

  it("lists the translations of each entry", () => {
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="bs" href="https://eminahbabovic.com/bs/about/"/>',
    );
    expect(xml).toContain('hreflang="x-default"');
  });

  it("gives a page in one language one entry and no translations", () => {
    const note = sitemapXml(site, [{ path: "/notes/first/", locale: "bs" }]);
    const locs = [...note.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(["https://eminahbabovic.com/bs/notes/first/"]);
    expect(note).not.toContain("xhtml:link");
  });
});

describe("requireSite", () => {
  it("fails instead of guessing a domain", () => {
    expect(() => requireSite(undefined)).toThrow(/site/);
  });
});

describe("ogImagePath", () => {
  it("names the image after the page, per locale", () => {
    expect(ogImagePath("/", "en")).toBe("/og/en/home.jpg");
    expect(ogImagePath("/bs/", "bs")).toBe("/og/bs/home.jpg");
    expect(ogImagePath("/bs/projects/slotbook/", "bs")).toBe(
      "/og/bs/projects-slotbook.jpg",
    );
    expect(ogTemplatePath("/about/", "en")).toBe("/og-template/en/about/");
  });
});
