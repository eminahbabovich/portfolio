import { expect, test, type Page } from "@playwright/test";

test("skip link is the first tab stop and moves focus to main content", async ({
  page,
  browserName,
}) => {
  // WebKit in Playwright moves Tab between buttons and fields only, never links,
  // like Safari before "Press Tab to highlight each item" is turned on.
  test.skip(browserName === "webkit", "Tab does not reach links in WebKit");
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("skip link is translated on the Bosnian page", async ({ page }) => {
  await page.goto("/bs/");
  await expect(
    page.getByRole("link", { name: "Preskoči na sadržaj" }),
  ).toBeAttached();
});

/**
 * Walks the page backwards with Shift+Tab from the last link and returns every focused
 * element that the sticky header partly covers although it would fit below it, or covers
 * entirely (WCAG 2.4.11).
 */
async function focusHiddenByHeader(page: Page): Promise<string[]> {
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await page.locator("main a").last().focus();
  const hidden: string[] = [];
  for (let step = 0; step < 80; step++) {
    await page.keyboard.press("Shift+Tab");
    const state = await page.evaluate(async () => {
      // Let a scroll that follows focus (focus-clearance.ts) land first.
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      const active = document.activeElement;
      const header = document.querySelector("header.site-header");
      if (!active || active === document.body || !header) return "done";
      if (header.contains(active)) return "done";
      const rect = active.getBoundingClientRect();
      const bottom = header.getBoundingClientRect().bottom;
      // Something taller than the space below the header can only be partly shown.
      const fits = rect.height <= window.innerHeight - bottom;
      if (rect.top >= bottom - 1 || (!fits && rect.bottom > bottom))
        return "ok";
      return `${active.tagName.toLowerCase()} "${(active.textContent ?? "").trim().slice(0, 40)}"`;
    });
    if (state === "done") break;
    if (state !== "ok") hidden.push(state);
  }
  return hidden;
}

for (const width of [320, 390, 1440]) {
  test(`focused elements stay clear of the sticky header at ${width}px`, async ({
    page,
  }) => {
    // Up to 80 Shift+Tab presses on two long pages; emulated phones in WebKit are slow.
    test.slow();
    await page.setViewportSize({ width, height: width > 800 ? 900 : 700 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of ["/", "/about/"]) {
      await page.goto(path);
      expect(await focusHiddenByHeader(page), path).toEqual([]);
    }
  });
}

/**
 * Static checks run in the page: text contrast (AA), accessible names, one h1, no
 * skipped heading levels, no duplicate ids, alt on every image.
 */
function auditPage(): string[] {
  type Rgba = [number, number, number, number];
  const problems: string[] = [];

  const parse = (value: string): Rgba | null => {
    const rgb = /rgba?\(([^)]+)\)/.exec(value);
    if (rgb?.[1]) {
      const [r = 0, g = 0, b = 0, a = 1] = rgb[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return [r, g, b, a];
    }
    const srgb =
      /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(value);
    if (srgb) {
      return [
        Number(srgb[1]) * 255,
        Number(srgb[2]) * 255,
        Number(srgb[3]) * 255,
        srgb[4] === undefined ? 1 : Number(srgb[4]),
      ];
    }
    return null;
  };
  const blend = (top: Rgba, under: Rgba): Rgba => [
    top[0] * top[3] + under[0] * (1 - top[3]),
    top[1] * top[3] + under[1] * (1 - top[3]),
    top[2] * top[3] + under[2] * (1 - top[3]),
    1,
  ];
  const luminance = ([r, g, b]: Rgba) => {
    const channel = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (a: Rgba, b: Rgba) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
      number,
      number,
    ];
    return (hi + 0.05) / (lo + 0.05);
  };
  const isVisible = (el: Element) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const style = getComputedStyle(e);
      if (style.visibility === "hidden" || Number(style.opacity) === 0)
        return false;
    }
    return true;
  };
  const backgroundOf = (el: Element): Rgba | null => {
    const layers: Rgba[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const style = getComputedStyle(e);
      if (style.backgroundImage !== "none") return null;
      const color = parse(style.backgroundColor);
      if (color && color[3] > 0) {
        layers.push(color);
        if (color[3] >= 1) break;
      }
    }
    let result: Rgba = [255, 255, 255, 1];
    for (const layer of layers.reverse()) result = blend(layer, result);
    return result;
  };
  const describe = (el: Element) =>
    `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;

  const checked = new Set<Element>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!walker.currentNode.textContent?.trim() || !el || checked.has(el))
      continue;
    checked.add(el);
    if (el.closest("svg, script, style, [aria-hidden='true'], .sr-only"))
      continue;
    if (!isVisible(el)) continue;
    const style = getComputedStyle(el);
    const color = parse(style.color);
    const background = backgroundOf(el);
    if (!color || !background) continue;
    let opacity = 1;
    for (let e: Element | null = el; e; e = e.parentElement) {
      opacity *= Number(getComputedStyle(e).opacity);
    }
    const shown = blend(
      [color[0], color[1], color[2], color[3] * opacity],
      background,
    );
    const size = parseFloat(style.fontSize);
    const large =
      size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const ratio = contrast(shown, background);
    if (ratio < (large ? 3 : 4.5) - 0.01) {
      problems.push(`contrast ${ratio.toFixed(2)}: ${describe(el)}`);
    }
  }

  const interactive = document.querySelectorAll(
    "a[href], button, input:not([type=hidden]), select, textarea",
  );
  for (const el of interactive) {
    if (el.closest("[aria-hidden='true'], [hidden], template")) continue;
    const labelledBy = el.getAttribute("aria-labelledby");
    const name =
      el.getAttribute("aria-label") ??
      (labelledBy
        ? labelledBy
            .split(" ")
            .map((id) => document.getElementById(id)?.textContent ?? "")
            .join(" ")
        : null) ??
      (el.id
        ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
            ?.textContent
        : null) ??
      (el instanceof HTMLElement ? el.innerText || el.textContent : "") ??
      "";
    const images = [...el.querySelectorAll("img[alt], svg title")]
      .map((i) => i.getAttribute("alt") ?? i.textContent)
      .join("");
    if (!`${name}${images}${el.getAttribute("title") ?? ""}`.trim()) {
      problems.push(`no accessible name: ${el.outerHTML.slice(0, 80)}`);
    }
  }

  const headings = [
    ...document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
  ].filter((h) => !h.closest("[hidden], [aria-hidden='true']"));
  const h1 = headings.filter((h) => h.tagName === "H1").length;
  if (h1 !== 1) problems.push(`${h1} h1 elements`);
  let previous = 0;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    if (previous && level > previous + 1) {
      problems.push(`h${previous} then h${level}: ${describe(heading)}`);
    }
    previous = level;
  }

  const ids = new Map<string, number>();
  for (const el of document.querySelectorAll("[id]")) {
    ids.set(el.id, (ids.get(el.id) ?? 0) + 1);
  }
  for (const [id, count] of ids) {
    if (count > 1) problems.push(`id "${id}" used ${count} times`);
  }

  for (const img of document.querySelectorAll("img:not([alt])")) {
    problems.push(`img without alt: ${img.getAttribute("src")}`);
  }
  return problems;
}

const auditedPaths = [
  "/",
  "/bs/",
  "/about/",
  "/cv/",
  "/projects/",
  "/projects/slotbook/",
  "/bs/projects/roomsplit/",
  "/log/portfolio/",
  "/notes/",
  "/no-such-page/",
];

for (const theme of ["dark", "light"] as const) {
  test(`pages pass contrast, name and heading checks in the ${theme} theme`, async ({
    page,
  }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    for (const path of auditedPaths) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await page.evaluate(auditPage), path).toEqual([]);
    }
  });
}
