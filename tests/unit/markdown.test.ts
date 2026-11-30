import { describe, expect, it } from "vitest";
import {
  parseInline,
  parseMarkdown,
  safeHref,
} from "../../src/lib/ai/markdown";

describe("safeHref", () => {
  it("allows site paths, https and mailto", () => {
    expect(safeHref("/bs/projects/slotbook/")).toBe("/bs/projects/slotbook/");
    expect(safeHref("https://github.com/x")).toBe("https://github.com/x");
    expect(safeHref("mailto:a@b.com")).toBe("mailto:a@b.com");
  });

  it("refuses scripts, protocol-relative and plain http links", () => {
    for (const href of [
      "javascript:alert(1)",
      "//evil.example",
      "http://evil.example",
      "data:text/html,x",
      "/path with space",
    ]) {
      expect(safeHref(href)).toBeNull();
    }
  });
});

describe("parseInline", () => {
  it("finds bold text, links, emails and bare https links", () => {
    expect(
      parseInline(
        "See **SlotBook** [here](/projects/slotbook/), mail a@b.com or https://x.dev/a.",
      ),
    ).toEqual([
      { type: "text", text: "See " },
      { type: "bold", text: "SlotBook" },
      { type: "text", text: " " },
      { type: "link", text: "here", href: "/projects/slotbook/" },
      { type: "text", text: ", mail " },
      { type: "link", text: "a@b.com", href: "mailto:a@b.com" },
      { type: "text", text: " or " },
      { type: "link", text: "https://x.dev/a", href: "https://x.dev/a" },
      { type: "text", text: "." },
    ]);
  });

  it("keeps only the label of an unsafe link", () => {
    // The link pattern stops at the first ")", so the leftover ")" stays as text.
    expect(parseInline("[click](javascript:alert(1))")).toEqual([
      { type: "text", text: "click)" },
    ]);
  });

  it("leaves HTML as plain text", () => {
    expect(parseInline("<img src=x onerror=alert(1)>")).toEqual([
      { type: "text", text: "<img src=x onerror=alert(1)>" },
    ]);
  });
});

describe("parseMarkdown", () => {
  it("splits paragraphs and joins wrapped lines", () => {
    expect(parseMarkdown("One\ntwo.\n\nThree.")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "One two." }] },
      { type: "paragraph", content: [{ type: "text", text: "Three." }] },
    ]);
  });

  it("builds bulleted and numbered lists", () => {
    const blocks = parseMarkdown(
      "Projects:\n*   **SlotBook**\n- RoomSplit\n\n1. First\n2) Second",
    );
    expect(blocks).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "Projects:" }] },
      {
        type: "list",
        ordered: false,
        items: [
          [{ type: "bold", text: "SlotBook" }],
          [{ type: "text", text: "RoomSplit" }],
        ],
      },
      {
        type: "list",
        ordered: true,
        items: [
          [{ type: "text", text: "First" }],
          [{ type: "text", text: "Second" }],
        ],
      },
    ]);
  });

  it("turns headings into plain paragraphs and survives half-streamed text", () => {
    expect(parseMarkdown("## Skills")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "Skills" }] },
    ]);
    expect(parseMarkdown("He built **Slot")).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "He built **Slot" }],
      },
    ]);
  });
});
