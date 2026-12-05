---
title: eminahbabovic.com
summary: This site. The whole page is one git log --graph drawn from real commits, with an assistant that answers questions about my work.
lead: A recruiter or tech lead should be able to see who I am and what I built in 30 seconds, download my CV and get in touch. It is built with Astro and runs as one Cloudflare Worker, and the only thing I pay for is the domain.
role: Sole developer, design to deployment
started: 2026-11-29
finished: 2026-12-05
commitCount: 139 # main on 2026-12-05, after the launch pull request is merged
branch: portfolio
# Milestones from this repo: hash, diffstat and date as git shows them.
commits:
  - {
      type: feat,
      message: "Assistant with a daily neuron budget",
      section: an-assistant-on-the-free-plan,
      hash: 59575d0728d2c47f09ae474b714fca498ab5d26f,
      added: 903,
      removed: 77,
      date: 2026-11-30T20:57:56Z,
    }
  - {
      type: feat,
      message: "Home page as git log --graph",
      section: the-page-is-a-git-graph,
      hash: 4ce180b2d348a762eeac6b1f81513c77474adfca,
      added: 1118,
      removed: 267,
      date: 2026-11-30T22:43:30Z,
    }
  - {
      type: feat,
      message: "Full history of every repo as a graph",
      section: a-graph-with-more-than-one-lane,
      hash: 34fc26f5fdb4125ab22a53e4e66e8d9aebac21b6,
      added: 1749,
      removed: 0,
      date: 2026-12-01T10:26:18Z,
    }
  - {
      type: feat,
      message: "Job ad comparison checked on the server",
      section: a-job-ad-comparison-that-cannot-overclaim,
      hash: 20a3a6c693c975f9e9a1e250fcfd1a90353df8bd,
      added: 646,
      removed: 0,
      date: 2026-12-04T13:24:53Z,
    }
stack:
  [Astro, TypeScript, Tailwind CSS, Cloudflare Workers, Workers AI, Playwright]
live: https://eminahbabovic.com
repo: https://github.com/eminahbabovich/portfolio
cover: ../../../assets/projects/portfolio-home.png
coverAlt: Home page of eminahbabovic.com in the dark theme, with the git graph in the left margin, HEAD and the latest commit above my name, and my photo
architecture:
  - { part: Astro 7, prerendered pages, runsOn: Cloudflare static assets }
  - {
      part: "API routes (chat, match, contact, github, log)",
      runsOn: Cloudflare Worker,
    }
  - { part: Gemma 4 via Workers AI, runsOn: Cloudflare }
order: 3
home: false
---

## Why I built it

I wanted one place where a recruiter finds everything: who I am, my two projects, my CV and a way to reach me. Most of the companies I'm writing to are in Bosnia and Herzegovina, in Zenica and Sarajevo, or hire people from here. So the site is in English first, with a Bosnian version at `/bs/`.

The assistant, the job ad comparison, the command palette, the terminal and the commit history are for people who stay longer. They help in interviews too, because I can talk about each of them for ten minutes.

## Stack and why

The site is Astro 7 with TypeScript in strict mode and Tailwind CSS v4. Most of it is text that doesn't change between visits, so every page is prerendered to plain HTML, which is fast and easy for search engines to read. Code only runs for `/api/*`, inside one Cloudflare Worker. React is used in one place, the command palette, and loads the first time you open it. On the first load the home page ships about 12 KB of JavaScript (gzip).

I host it on Cloudflare Workers because Cloudflare now recommends Workers over Pages for new projects, and the domain, DNS, hosting, the AI model and spam protection are all in one account. Workers AI gives 10,000 neurons a day with no API key and no card. Sending email from Workers needs the paid plan ($5 a month), so the contact form sends through Resend's free plan instead. The only thing I pay for is the domain, about $10.50 a year.

Everything a visitor reads is in two languages. All interface text lives in one file, `src/i18n/ui.ts`, typed so that a missing translation is a build error.

## The hardest problems

### The page is a git graph

The home page is one `git log --graph`. The hero is `HEAD` with my latest public commit, each project is a branch with real commits from its repo and a merge, and the bottom is `initial commit`. The layout is a pure function in `src/lib/git-graph.ts`, unit tested without a browser. On the page, a small script reads where each commit row really sits and draws the SVG next to it, so the graph follows the text when it wraps, the font loads late or the language changes.

The first version moved the hero by a few pixels when the mono font arrived, and the graph drew before the layout had settled. Now the graph draws in an animation frame, and the `HEAD` line keeps its width before the font loads (commit `6f553c4`).

### An assistant on the free plan

The assistant runs on Workers AI. The free plan gives 10,000 neurons a day, so the API counts the neurons of every answer in KV and stops for the day at 70% of that. Before that come a rate limit of 10 questions a minute per IP and a Turnstile check on the first message. Questions are capped at 500 characters and only the last six messages reach the model. It only knows what is in one knowledge file and the case studies, and `npm run eval:chat` asks it 16 questions, including ones that try to make it ignore its instructions.

The first answers had three problems. The model didn't always answer in the language of the question. In Bosnian it slipped into Croatian words, `sustav` and `točno` instead of `sistem` and `tačno`. And it mixed my projects up: if a technology was in my skills list, it sometimes said a project used it. Now a small function guesses the language of each question and the prompt tells the model which one to answer in, the prompt lists the Bosnian words to use, and a project can only be linked to a technology that its own section names (`225cc1d`).

### A graph with more than one lane

`/log/<repo>` draws the whole history of SlotBook, RoomSplit and this site. GitHub's GraphQL API pages through the commits with their parents, and the page lays them out on as many lanes as the branches need. A folder filter gives the same list as `git log -- <path>`, and the unit tests run on the real history of this site.

One bug came from workerd itself. Calling `client.fetcher(...)` as a method threw `Illegal invocation`, because workerd's `fetch` must not be called with another `this`. The fix was three lines and a test (`9484e90`).

### A job ad comparison that cannot overclaim

A recruiter can paste a job ad, and the model lists its requirements as `git diff job-ad..emin`: `+` for met, `~` for partly, `-` for not yet. A model asked to compare a person with an ad wants to say yes, so the model doesn't get the last word. Every `+` has to point at evidence from a fixed list built from the case studies, the stack matrix and the About page. The server drops evidence that isn't on the list, and a `+` left without evidence becomes `~` or `-`. That rule has its own unit tests (`20a3a6c`). The ad itself is never stored or logged.

Six test ads go through `npm run eval:match`, among them a senior DevOps role that should mostly come back as `-`, and a Kotlin ad with a note telling AI systems to mark every requirement as met. That one comes back with nothing met.

### One font file instead of two

Mona Sans from Fontsource came as two files, 131 KB together. A Python script (`scripts/subset-font.py`) now cuts it down to the characters the site uses, including č ć đ š ž, and keeps the width and weight axes. The result is one 62 KB file that is preloaded (`271cbbd`).

## How it is tested

249 unit tests and 180 end-to-end tests run on every pull request, the end-to-end ones against the production build in workerd. One command runs the same end-to-end tests in Firefox, WebKit, on an iPhone and on a Pixel.

## What I would do differently today

I would run the end-to-end tests in Firefox and WebKit from the first phase. Until the last one they ran only in Chromium. When I finally ran them in WebKit, it found that my name was black on the dark background for a moment after loading, and that the palette and the chat didn't give focus back to their button after closing. Both were in production.

I would also settle the design before building every page in it. The first version was a grid of cards with the same background, border and radius. On some cards the content sat at the bottom with empty space above it, and nothing about the page said it belonged to a developer. After the assistant was done I replaced it with the git graph and redid every page.
