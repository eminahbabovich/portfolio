import { describe, expect, it } from "vitest";
import { rssXml, type Feed } from "../../src/lib/rss";

const feed: Feed = {
  title: "Notes · Emin Ahbabović",
  description: "Notes on building & deploying apps",
  link: "https://eminahbabovic.com/notes/",
  self: "https://eminahbabovic.com/rss.xml",
  items: [
    {
      title: "Kako sam <deployao> Spring Boot",
      description: "Šta je puklo & zašto",
      url: "https://eminahbabovic.com/bs/notes/deploy/",
      date: new Date("2026-12-10T00:00:00Z"),
      lang: "bs",
    },
    {
      title: "How I built SlotBook",
      description: "Three weeks, one booking app.",
      url: "https://eminahbabovic.com/notes/slotbook/",
      date: new Date("2026-12-02T00:00:00Z"),
      lang: "en",
    },
  ],
};

describe("rssXml", () => {
  const xml = rssXml(feed);

  it("is an RSS 2.0 channel that points at itself", () => {
    expect(
      xml.startsWith(
        '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"',
      ),
    ).toBe(true);
    expect(xml).toContain(
      '<atom:link href="https://eminahbabovic.com/rss.xml" rel="self" type="application/rss+xml"/>',
    );
    expect(xml).toContain("<link>https://eminahbabovic.com/notes/</link>");
  });

  it("escapes text so a title can never break the XML", () => {
    expect(xml).toContain(
      "<title>Kako sam &lt;deployao&gt; Spring Boot</title>",
    );
    expect(xml).toContain(
      "<description>Šta je puklo &amp; zašto</description>",
    );
    expect(xml).toContain(
      "<description>Notes on building &amp; deploying apps</description>",
    );
  });

  it("gives every item its link, date and language", () => {
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml).toContain(
      '<guid isPermaLink="true">https://eminahbabovic.com/bs/notes/deploy/</guid>',
    );
    expect(xml).toContain("<pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate>");
    expect(xml).toContain("<dc:language>bs</dc:language>");
    expect(xml).toContain("<dc:language>en</dc:language>");
  });

  it("dates the channel by its newest note, not by the build", () => {
    expect(xml).toContain(
      "<lastBuildDate>Thu, 10 Dec 2026 00:00:00 GMT</lastBuildDate>",
    );
  });

  it("stays valid with no notes", () => {
    const empty = rssXml({ ...feed, items: [] });
    expect(empty).not.toContain("<item>");
    expect(empty).not.toContain("lastBuildDate");
    expect(empty).toContain("</channel>\n</rss>\n");
  });
});
