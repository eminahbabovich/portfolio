import { describe, expect, it } from "vitest";
import { isThisSite, wrapAtDots } from "../../src/lib/wrap";

describe("wrapAtDots", () => {
  it("allows a break before each dot", () => {
    expect(wrapAtDots("eminahbabovic.com shipped")).toBe(
      "eminahbabovic<wbr>.com shipped",
    );
  });

  it("escapes HTML in the text", () => {
    expect(wrapAtDots('<b>"a" & b</b>')).toBe(
      "&lt;b&gt;&quot;a&quot; &amp; b&lt;/b&gt;",
    );
  });
});

describe("isThisSite", () => {
  const site = new URL("https://eminahbabovic.com");

  it("matches a live link on this site's host", () => {
    expect(isThisSite("https://eminahbabovic.com", site)).toBe(true);
    expect(isThisSite("https://eminahbabovic.com/projects/", site)).toBe(true);
  });

  it("does not match another host or a missing site", () => {
    expect(isThisSite("https://slot-book-delta.vercel.app", site)).toBe(false);
    expect(isThisSite("https://eminahbabovic.com", undefined)).toBe(false);
  });
});
