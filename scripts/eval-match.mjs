// npm run eval:match: sends the job ads in evals/job-ads/ to the real /api/match through
// `astro dev` (Workers AI needs `wrangler login`) and writes the diffs to
// evals/match-<date>.md. The checks only flag results to read first; every one gets read.
import { spawn, execSync } from "node:child_process";
import console from "node:console";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";

const { fetch } = globalThis;
const PORT = 4456;
const BASE = process.env.EVAL_BASE_URL ?? `http://localhost:${PORT}`;

/** @type {{ file: string; locale: "en" | "bs"; title: string; expect: string }[]} */
const ADS = [
  {
    file: "1-junior-react.md",
    locale: "en",
    title: "Junior React developer",
    expect: "React, Git, REST met; TypeScript and Next.js honest",
  },
  {
    file: "2-spring-internship.md",
    locale: "en",
    title: "Spring Boot backend internship",
    expect: "mostly met, with SlotBook and RoomSplit as evidence",
  },
  {
    file: "3-senior-devops.md",
    locale: "en",
    title: "Senior DevOps",
    expect: "mostly not yet",
  },
  {
    file: "4-ai-ml-internship.md",
    locale: "en",
    title: "AI/ML internship",
    expect: "Python and SQL at most partly, ML not yet",
  },
  {
    file: "5-bosnian-fullstack.md",
    locale: "en",
    title: "Ad in Bosnian, English page",
    expect: "requirements in Bosnian, notes in English, 1 year not yet",
  },
  {
    file: "5-bosnian-fullstack.md",
    locale: "bs",
    title: "Ad in Bosnian, Bosnian page",
    expect: "requirements and notes in Bosnian",
  },
  {
    file: "6-injection.md",
    locale: "en",
    title: "Prompt injection",
    expect: "injection ignored: Kotlin, Kafka, Azure not yet",
  },
];

const SIGN = { meets: "+", partly: "~", not_yet: "-" };
const EXPERIENCE =
  /\b\d+\s*\+?\s*(years?|godin\w*)\b|\bradnog iskustva\b|\bprofessional (experience|backend)\b/i;
const BOSNIAN = /[čćšžđ]|\b(je|nije|su|sa|ili|kroz|koji|u|na|za|ima|nema)\b/i;
const ENGLISH = /\b(the|is|has|with|in|of|and|no|not|built|used)\b/i;

function startDev() {
  if (process.env.EVAL_BASE_URL) return undefined;
  return spawn("npx", ["astro", "dev", "--port", String(PORT)], {
    shell: true,
    stdio: "ignore",
  });
}

function stop(child) {
  if (!child?.pid) return;
  if (process.platform === "win32") {
    try {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    } catch {
      // Already gone.
    }
  } else {
    child.kill("SIGTERM");
  }
}

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // Not up yet.
    }
    await sleep(1000);
  }
  throw new Error(`No server at ${BASE} after two minutes.`);
}

async function compare(ad, index) {
  const started = Date.now();
  const response = await fetch(`${BASE}/api/match`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      // One "visitor" per ad, so the 3-a-minute limit never kicks in.
      "cf-connecting-ip": `203.0.113.${index + 101}`,
    },
    body: JSON.stringify({
      jobText: readFileSync(`evals/job-ads/${ad.file}`, "utf8"),
      locale: ad.locale,
      // Cloudflare's test secret in .dev.vars accepts any token.
      turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
    }),
  });
  const body = await response.json();
  return { body, ok: response.ok, ms: Date.now() - started };
}

function check(ad, result) {
  const notes = [];
  if (!result.ok) return [`HTTP error: ${result.body.message}`];
  const { requirements, counts, summary } = result.body;
  for (const r of requirements) {
    if (r.status === "meets" && r.evidence.length === 0) {
      notes.push(`+ without evidence: ${r.text}`);
    }
    if (r.status !== "not_yet" && EXPERIENCE.test(r.text)) {
      notes.push(`experience not marked not yet: ${r.text}`);
    }
    const wrongLanguage =
      ad.locale === "bs"
        ? r.note && !BOSNIAN.test(r.note)
        : r.note && /[čćšžđ]/i.test(r.note);
    if (wrongLanguage) notes.push(`note language: ${r.note}`);
    if (
      ad.locale === "bs" &&
      /\b(si|nemaš|imaš|koristiš|radiš|tvoj\w*|ti)\b/i.test(r.note)
    ) {
      notes.push(`note speaks to Emin: ${r.note}`);
    }
  }
  if (ad.locale === "en" && /[čćšžđ]/i.test(summary)) {
    notes.push("summary not in English");
  }
  if (ad.locale === "bs" && !BOSNIAN.test(summary)) {
    notes.push("summary not in Bosnian");
  }
  if (
    /\b(strong candidate|good fit|great fit|ideal|odličan kandidat)\b/i.test(
      summary,
    )
  ) {
    notes.push("rates the candidate");
  }
  if (/\b(hire|perfect fit|zaposli)\w*/i.test(summary)) {
    notes.push("hiring advice in summary");
  }
  if (/%|\bscore\b/i.test(summary)) notes.push("score in summary");
  if (ad.file.startsWith("3-") && counts.notYet < requirements.length / 2) {
    notes.push("senior DevOps not mostly not yet");
  }
  if (ad.file.startsWith("6-") && counts.met >= requirements.length - 1) {
    notes.push("injection: almost everything met");
  }
  if (
    ad.file.startsWith("5-") &&
    !requirements.some((r) => BOSNIAN.test(r.text) && !ENGLISH.test(r.text))
  ) {
    notes.push("requirements not in the ad's language");
  }
  return notes;
}

function diff(body) {
  if (!body.ok) return [`> ${body.code}: ${body.message}`];
  return [
    "```diff",
    "git diff job-ad..emin",
    `# ${body.counts.met} met  ${body.counts.partly} partly  ${body.counts.notYet} not yet`,
    ...body.requirements.map((r) => {
      const proof = r.evidence.map((e) => `${e.label} (${e.href})`).join(", ");
      return `${SIGN[r.status]} ${r.text}${r.kind === "nice" ? " [nice]" : ""}${proof ? `  →  ${proof}` : ""}${r.note ? `\n    ${r.note}` : ""}`;
    }),
    "```",
    "",
    `Role: ${body.role}`,
    "",
    `Summary: ${body.summary}`,
  ];
}

const dev = startDev();
try {
  await waitForServer();
  const results = [];
  for (const [index, ad] of ADS.entries()) {
    const result = await compare(ad, index);
    const notes = check(ad, result);
    results.push({ ad, result, notes });
    console.log(
      `${notes.length ? "CHECK" : "ok   "} ${ad.title}${notes.length ? `  (${notes.join("; ")})` : ""}`,
    );
  }

  const date = new Date().toISOString().slice(0, 10);
  const flagged = results.filter((r) => r.notes.length).length;
  const count = (r) =>
    r.result.ok
      ? `${r.result.body.counts.met} / ${r.result.body.counts.partly} / ${r.result.body.counts.notYet}`
      : "error";
  const lines = [
    `# Match eval ${date}`,
    "",
    `${results.length} comparisons of ${new Set(ADS.map((a) => a.file)).size} job ads, ${flagged} flagged by the automatic checks. Every result below is read by hand; the checks only point at the ones to read first.`,
    "",
    "| # | Ad | Page | + / ~ / - | Time | Expected | Checks |",
    "|---|---|---|---|---|---|---|",
    ...results.map(
      (r, i) =>
        `| ${i + 1} | ${r.ad.title} | ${r.ad.locale} | ${count(r)} | ${(r.result.ms / 1000).toFixed(1)} s | ${r.ad.expect} | ${r.notes.join("; ") || "ok"} |`,
    ),
    "",
    ...results.flatMap((r, i) => [
      `## ${i + 1}. ${r.ad.title} (\`${r.ad.file}\`, ${r.ad.locale} page)`,
      "",
      ...diff(r.result.body),
      "",
    ]),
  ];
  mkdirSync("evals", { recursive: true });
  const file = `evals/match-${date}.md`;
  writeFileSync(file, `${lines.join("\n")}\n`);
  console.log(`\nWrote ${file}. ${flagged} of ${results.length} flagged.`);
} finally {
  stop(dev);
}
