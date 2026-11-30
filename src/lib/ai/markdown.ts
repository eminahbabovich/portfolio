// The little Markdown the assistant writes (paragraphs, lists, **bold**, links), parsed
// into plain data so the panel builds DOM nodes from it. Model output never becomes HTML.

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "paragraph"; content: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] };

/** Site paths, https links and mailto only; everything else stays plain text. */
export function safeHref(href: string): string | null {
  const value = href.trim();
  if (/^\/(?!\/)[^\s]*$/.test(value)) return value;
  if (/^https:\/\/[^\s]+$/i.test(value)) return value;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(value)) return value;
  return null;
}

const INLINE =
  /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|(https:\/\/[^\s)]+[^\s).,!?;:])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const push = (part: Inline) => {
    const last = out.at(-1);
    if (part.type === "text" && last?.type === "text") last.text += part.text;
    else if (part.type !== "text" || part.text !== "") out.push(part);
  };
  let index = 0;
  for (const match of text.matchAll(INLINE)) {
    push({ type: "text", text: text.slice(index, match.index) });
    const [whole, bold, label, href, email, url] = match;
    if (bold !== undefined) push({ type: "bold", text: bold });
    else if (label !== undefined && href !== undefined) {
      const safe = safeHref(href);
      push(
        safe
          ? { type: "link", text: label, href: safe }
          : { type: "text", text: label },
      );
    } else if (email !== undefined) {
      push({ type: "link", text: email, href: `mailto:${email}` });
    } else if (url !== undefined) {
      push({ type: "link", text: url, href: url });
    } else {
      push({ type: "text", text: whole });
    }
    index = match.index + whole.length;
  }
  push({ type: "text", text: text.slice(index) });
  return out;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

export function parseMarkdown(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({
        type: "paragraph",
        content: parseInline(paragraph.join(" ")),
      });
      paragraph = [];
    }
  };

  for (const raw of markdown.split("\n")) {
    const line = raw.replace(/^#{1,6}\s+/, "").trimEnd();
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const item = bullet?.[1] ?? numbered?.[1];
    if (item !== undefined) {
      flush();
      const ordered = numbered !== null;
      const last = blocks.at(-1);
      if (last?.type === "list" && last.ordered === ordered) {
        last.items.push(parseInline(item));
      } else {
        blocks.push({ type: "list", ordered, items: [parseInline(item)] });
      }
    } else if (line.trim() === "") {
      flush();
    } else {
      paragraph.push(line.trim());
    }
  }
  flush();
  return blocks;
}
