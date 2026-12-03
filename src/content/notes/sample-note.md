---
title: Sample note for checking the reading layout
description: A test page with every kind of block a note can have. It is a draft, so it never reaches the live site, and it gets deleted once the first real note is in.
date: 2026-12-02
lang: en
tags: [test]
draft: true
---

This page exists to check how a note reads: line length, text size, spacing between blocks and how code looks in both themes. None of it is a real note.

## A heading inside a note

A paragraph with `inline code`, a [link to the projects page](/projects/) and **bold text**. Lines stay under 680 pixels, which keeps them around 70 characters long.

### A smaller heading

1. A numbered list
2. with a second item
3. and a third one that is long enough to wrap onto a second line on a phone screen

- A bulleted list
- with two items

> A quote, for when a note cites an error message or someone else's words.

## Code

```java
public record Greeting(String name) {
    // A comment, to check its colour against the code around it.
    public String text() {
        return "Hello, " + name + "!";
    }
}
```

```ts
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection("notes", (note) => !note.data.draft);
  return notes.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
```

```bash
npm run build && npx wrangler deploy
```

---

A last paragraph after a rule, to see the spacing at the end of a note.
