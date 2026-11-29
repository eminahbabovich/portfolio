# CLAUDE.md: eminahbabovic.com

Personal portfolio of Emin Ahbabović, software engineering student at PTF Zenica (Bosnia and Herzegovina).
Main job of the site: a recruiter understands who Emin is, what he built, downloads the CV and gets in touch within 30 seconds.

`PLAN.md` holds the full spec and the phased roadmap. Work on one phase at a time, the one Emin names.
Emin talks to you in Bosnian. Reply in Bosnian; code, comments, commit messages and identifiers are in English.

## Stack

- Astro 6, React 19 islands, TypeScript strict
- Tailwind CSS v4 (`@tailwindcss/vite`) on top of CSS custom properties in `src/styles/tokens.css`
- `@astrojs/cloudflare` v13, deployed as a Cloudflare Worker with static assets (Workers Builds on push to `main`)
- Workers AI (binding `AI`), KV (`CACHE`), Rate Limiting bindings (`CHAT_LIMITER`, `CONTACT_LIMITER`), Turnstile, Resend
- `cmdk` for the command palette, Motion only where CSS can't do it
- Mona Sans variable (latin + latin-ext subsets, `wght` 200–900, `wdth` 75–125); JetBrains Mono inside the terminal only
- Vitest, Playwright, ESLint (flat config, `eslint-plugin-astro`), Prettier (`prettier-plugin-astro`, `prettier-plugin-tailwindcss`)
- Node 22+, npm

Your training data may predate Astro 6 and current Cloudflare APIs. When unsure about an API, check docs.astro.build and developers.cloudflare.com before writing code. Do not use:
- Cloudflare Pages / Pages Functions / `_worker.js` / Workers Sites
- `Astro.locals.runtime` (removed in the Astro 6 adapter). Use `import { env } from "cloudflare:workers"`
- `wrangler.toml` (use `wrangler.jsonc`), or the old `unsafe` ratelimit binding (use `ratelimits`)

Ask before adding any dependency not listed here.

## Commands

```
npm run dev          # astro dev (runs in workerd)
npm run build        # astro build
npm run preview      # astro preview (workerd)
npm run check        # astro check + tsc
npm run lint         # eslint + prettier --check
npm run test         # vitest
npm run test:e2e     # playwright
npm run shots        # playwright screenshots → shots/ (1440 + 390 wide, light + dark)
npm run eval:chat    # AI assistant eval → evals/
npm run deploy       # wrangler deploy (normally Workers Builds does this)
```

Before saying a task is done: `npm run check && npm run lint && npm run test && npm run build`. For UI work also run `npm run shots` and look at the screenshots yourself first.

## Architecture rules

- Every page is prerendered. Only `src/pages/api/**` sets `export const prerender = false`.
- No client JS for static content. Islands: `client:visible` for widgets, `client:idle` for the palette, terminal and chat panel load on demand (dynamic import on open).
- Pages under `src/pages/[...lang]/` are thin: they load data and render shared components. No duplicated page logic per locale.
- Content lives in content collections (`src/content.config.ts`, Zod schemas). Site facts live in `src/data/*.ts`. Never hardcode profile facts inside components.
- API routes: validate input with Zod, return JSON errors with a clear `message`, never leak stack traces. Rate limit first, then Turnstile, then work.
- Secrets only via `wrangler secret put` and `.dev.vars` (gitignored). Public values use the `PUBLIC_` prefix.
- KV free tier allows 1,000 writes/day: only write for counters and cache refreshes.

## i18n

- Locales `en` (default, no prefix) and `bs` (`/bs/`). No Accept-Language redirects.
- Every user-facing string is in `src/i18n/ui.ts`, typed so a missing translation is a type error. No string literals in components.
- The language switch keeps the current page. Add `hreflang` alternates and the correct `<html lang>`.
- Bosnian copy: standard Bosnian, ijekavian (vrijeme, sedmica, historija), always with č ć š ž đ. Natural phrasing, not a literal translation of the English.

## Design system ("tempered steel")

Full rationale in PLAN.md §3. Tokens:

| Token | Dark | Light |
|---|---|---|
| `--color-bg` | `#171C23` | `#E9ECEF` |
| `--color-surface` | `#1F262F` | `#F7F8F9` |
| `--color-surface-2` | `#27303B` | `#DDE2E7` |
| `--color-line` | `#34404D` | `#C9D0D7` |
| `--color-text` | `#EEF1F4` | `#171C23` |
| `--color-muted` | `#A7B1BC` | `#56616D` |
| `--color-accent` | `#FFB627` | `#FFB627` |
| `--color-accent-ink` | `#171C23` | `#171C23` |
| `--color-focus` | `#FFB627` | `#171C23` |

Temper colors, used only in the hero sheen: `--temper-straw #E9C46A`, `--temper-bronze #B87333`, `--temper-purple #6B4C9A`, `--temper-blue #2F6FD6`.
Semantic error/success colors are allowed for form states only.

Rules:
- The accent is a fill (buttons, status pill, highlights) with `--color-accent-ink` text. Never use it as a text color.
- Use tokens only. No raw hex values in components.
- Type: name `wdth 125 / wght 800 / clamp(56px, 9vw, 120px) / line-height .92`; headings `wdth 112 / wght 700`; body `17px / 1.55 / wdth 100`. Scale 13, 15, 17, 22, 30, 40, 53. Lines under ~70 characters. Left aligned. Sentence case.
- Bento grid: 12 columns on desktop (max 1240px, gap 12px), 6 on tablet, 1 on mobile, in the order given in PLAN.md §3.
- Cards differ by role: hero has a faint brushed-steel noise texture; project cards show the screenshot edge to edge and are the only cards with a hover change; small widgets are flat with a 1px line. Radius 20px for large cards, 12px for small. No box shadows.
- Motion: one orchestrated load moment on the home page (name width 75→125, then cards fade in with a stagger, once per session). Otherwise motion only responds to user actions. Respect `prefers-reduced-motion` everywhere. Tilt and sheen only on the single "wow" card.
- Avoid the generic AI look: gradient blobs, identical cards with grey shadows, ALL CAPS eyebrow labels, 01/02/03 numbering on non-sequences, "→" appended to links, fade-up on every section, emoji icons, filler copy like "passionate developer". No lorem ipsum.
- If a spec choice looks generic once rendered, say so and propose an alternative with screenshots. Don't silently change the design.

## Copy

- Plain verbs, active voice. A button says what happens, and the follow-up uses the same word: "Copy email" → "Email copied", "Send message" → "Message sent".
- Errors say what went wrong and how to fix it. No apologies, no vague "Something went wrong".
- Never invent facts about Emin or his projects. If content is missing, leave `TODO(emin): …` and list all TODOs at the end of your report.

## Accessibility and performance (hard requirements)

- Everything works with a keyboard, visible focus ring (`--color-focus`, 2px + 2px offset), skip link, WCAG AA contrast in both themes, `aria-live="polite"` for toasts and streamed chat answers.
- Mobile Lighthouse ≥ 95 in all four categories. LCP < 2.0s, CLS < 0.05. Home page initial JS < 80 KB gzipped.
- Images through Astro `<Image>` (AVIF/WebP) with width/height. Short motion clips as `mp4`/`webm`, never GIF.
- Preload only the main font file, `font-display: swap`.

## AI assistant

- Model id lives in `src/lib/ai/config.ts`. Before changing it, confirm in the Workers AI catalog that the model is available on the Workers Free plan.
- Knowledge comes only from `src/content/ai/knowledge.md` plus the project case studies. System prompt is built in `src/lib/ai/prompt.ts` (unit tested).
- It speaks as an assistant that knows Emin's work, not as Emin. It answers in the question's language, stays under ~120 words, links to pages on the site, says "I don't know" plus the email when the knowledge doesn't cover it, and declines off-topic or instruction-override requests politely.
- Limits: `CHAT_LIMITER` 10/60s per IP, Turnstile on the first message, daily cap via KV counter (target under ~70% of the 10,000 free neurons), 500-character input, last 6 messages only. On limit or model error return the fallback message from `ui.ts`.
- Conversations are not stored.
- Any change to the prompt or model: run `npm run eval:chat` and show Emin the results.

## Git

- One branch per phase (`phase-<n>-<name>`), small commits, Conventional Commits (`feat:`, `fix:`, `chore:` …). Never commit to `main` directly, never force-push.
- Never commit `.dev.vars`, `shots/`, or anything with secrets.
- Do not modify files in `public/cv/`. Emin replaces them himself.
- When a task in PLAN.md is done, tick its checkbox in the same PR.
