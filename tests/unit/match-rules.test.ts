import { describe, expect, it } from "vitest";
import {
  buildEvidence,
  type EvidenceInput,
} from "../../src/lib/match/evidence";
import {
  asksForExperience,
  clip,
  enforceRules,
  MAX_NOTE_CHARS,
  MAX_REQUIREMENTS,
  twoSentences,
} from "../../src/lib/match/rules";
import {
  matchRequestSchema,
  parseModelOutput,
  type ModelOutput,
  type ModelRequirement,
} from "../../src/lib/match/schema";

const slotbook = {
  slug: "slotbook",
  title: "SlotBook",
  branch: "slotbook",
  stack: ["Spring Boot", "PostgreSQL", "React", "Testcontainers"],
  commits: [
    {
      hash: "b29346f60531907c82165e33b4cb7a3b130c5f15",
      message: "Twenty concurrent bookings, one winner",
      section: "twenty-clicks-at-once-one-slot",
    },
  ],
};
const portfolio = {
  slug: "portfolio",
  title: "eminahbabovic.com",
  branch: "portfolio",
  stack: ["Astro", "TypeScript"],
  commits: [],
};
const input: EvidenceInput = {
  en: [slotbook, portfolio],
  bs: [
    {
      ...slotbook,
      commits: [
        {
          hash: "b29346f60531907c82165e33b4cb7a3b130c5f15",
          message: "Dvadeset rezervacija, jedan pobjednik",
          section: "dvadeset-klikova",
        },
      ],
    },
    portfolio,
  ],
};
const evidence = buildEvidence(input);

const requirement = (
  overrides: Partial<ModelRequirement>,
): ModelRequirement => ({
  text: "REST APIs with Spring Boot",
  kind: "must",
  status: "meets",
  evidence: ["slotbook"],
  note: "",
  ...overrides,
});
const output = (requirements: ModelRequirement[]): ModelOutput => ({
  role: "Junior Backend Developer",
  requirements,
  summary: "Emin fits the backend part. He has no professional experience yet.",
});

describe("buildEvidence", () => {
  it("has unique ids, all pointing at pages on this site", () => {
    const ids = evidence.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of evidence) {
      expect(item.href.en).toMatch(/^\/(?!\/)/);
      expect(item.href.bs).toMatch(/^\/bs\//);
    }
  });

  it("covers projects, their commits, the race demo, this site, education and languages", () => {
    const ids = evidence.map((item) => item.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "slotbook",
        "slotbook-b29346f",
        "slotbook-race",
        "portfolio",
        "edu-ptf",
        "lang-english",
        "lang-german",
        "lang-bosnian",
      ]),
    );
  });

  it("links a commit to its section in each language", () => {
    const commit = evidence.find((item) => item.id === "slotbook-b29346f");
    expect(commit?.href).toEqual({
      en: "/projects/slotbook/#twenty-clicks-at-once-one-slot",
      bs: "/bs/projects/slotbook/#dvadeset-klikova",
    });
    expect(commit?.label.bs).toBe("Dvadeset rezervacija, jedan pobjednik");
  });

  it("points this site at its case study, with the stack matrix's skills", () => {
    const site = evidence.find((item) => item.id === "portfolio");
    expect(site?.href).toEqual({
      en: "/projects/portfolio/",
      bs: "/bs/projects/portfolio/",
    });
    expect(site?.skills).toEqual(
      expect.arrayContaining(["TypeScript", "Tailwind CSS", "Astro"]),
    );
  });

  it("takes project skills from the stack and the stack matrix", () => {
    const project = evidence.find((item) => item.id === "slotbook");
    expect(project?.skills).toEqual(
      expect.arrayContaining(["Spring Boot", "Java", "Docker", "Flyway"]),
    );
    expect(project?.skills).not.toContain("TypeScript");
  });
});

describe("matchRequestSchema", () => {
  it("accepts a locale and trims the ad", () => {
    const parsed = matchRequestSchema.parse({
      jobText: "  ad  ",
      locale: "bs",
      turnstileToken: "t",
    });
    expect(parsed.jobText).toBe("ad");
  });

  it("rejects an unknown locale or a missing ad", () => {
    expect(
      matchRequestSchema.safeParse({ jobText: "x", locale: "de" }).success,
    ).toBe(false);
    expect(matchRequestSchema.safeParse({ locale: "en" }).success).toBe(false);
  });
});

describe("parseModelOutput", () => {
  const valid = output([requirement({})]);

  it("reads the OpenAI-style answer Workers AI returns", () => {
    const raw = {
      choices: [{ message: { content: JSON.stringify(valid) } }],
      usage: { neurons: 3 },
    };
    expect(parseModelOutput(raw)?.role).toBe("Junior Backend Developer");
  });

  it("reads an object, a { response } wrapper and a fenced string", () => {
    expect(parseModelOutput(valid)).not.toBeNull();
    expect(parseModelOutput({ response: valid })).not.toBeNull();
    expect(
      parseModelOutput(`Here:\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``),
    ).not.toBeNull();
  });

  it("returns null for broken JSON or a wrong shape", () => {
    expect(parseModelOutput("{ not json")).toBeNull();
    expect(parseModelOutput({ role: "x", requirements: [] })).toBeNull();
    expect(
      parseModelOutput({
        ...valid,
        requirements: [{ text: "x", status: "yes" }],
      }),
    ).toBeNull();
    expect(parseModelOutput(null)).toBeNull();
  });
});

describe("enforceRules", () => {
  it("drops evidence ids that are not on the whitelist", () => {
    const result = enforceRules(
      output([requirement({ evidence: ["slotbook", "google", "slotbook"] })]),
      evidence,
      "en",
    );
    expect(result.requirements[0]?.evidence.map((e) => e.id)).toEqual([
      "slotbook",
    ]);
  });

  it("turns meets without valid evidence into partly when there is a note", () => {
    const result = enforceRules(
      output([
        requirement({ evidence: ["made-up"], note: "Used in a course." }),
      ]),
      evidence,
      "en",
    );
    expect(result.requirements[0]?.status).toBe("partly");
  });

  it("turns meets without evidence and without a note into not yet", () => {
    const result = enforceRules(
      output([requirement({ evidence: [], note: "" })]),
      evidence,
      "en",
    );
    expect(result.requirements[0]?.status).toBe("not_yet");
  });

  it("never lets a request for years of experience pass", () => {
    const result = enforceRules(
      output([
        requirement({ text: "2+ years of professional experience" }),
        requirement({ text: "Najmanje 3 godine iskustva", status: "partly" }),
      ]),
      evidence,
      "bs",
    );
    expect(result.requirements.map((r) => r.status)).toEqual([
      "not_yet",
      "not_yet",
    ]);
    expect(result.requirements[0]?.evidence).toEqual([]);
  });

  it("resolves evidence into links in the page's language", () => {
    const result = enforceRules(
      output([requirement({ evidence: ["slotbook-race"] })]),
      evidence,
      "bs",
    );
    expect(result.requirements[0]?.evidence[0]).toEqual({
      id: "slotbook-race",
      label: "Dvadeset zahtjeva za jedan termin",
      href: "/bs/projects/slotbook/#race",
      branch: "slotbook",
    });
  });

  it("keeps at most twelve requirements, musts first", () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      requirement({ text: `R${i}`, kind: i < 5 ? "nice" : "must" }),
    );
    const result = enforceRules(output(many), evidence, "en");
    expect(result.requirements).toHaveLength(MAX_REQUIREMENTS);
    expect(result.requirements[0]?.text).toBe("R5");
    expect(result.requirements.at(-1)?.kind).toBe("nice");
  });

  it("clips notes and keeps two sentences of summary", () => {
    const result = enforceRules(
      {
        ...output([requirement({ note: "word ".repeat(60) })]),
        summary: "One. Two. Three.",
      },
      evidence,
      "en",
    );
    expect(result.requirements[0]?.note.length).toBeLessThanOrEqual(
      MAX_NOTE_CHARS,
    );
    expect(result.requirements[0]?.note.endsWith("…")).toBe(true);
    expect(result.summary).toBe("One. Two.");
  });

  it("counts statuses from the final result, not from the model", () => {
    const result = enforceRules(
      output([
        requirement({}),
        requirement({ evidence: [] }),
        requirement({ status: "partly", evidence: [], note: "Some." }),
      ]),
      evidence,
      "en",
    );
    expect(result.counts).toEqual({ met: 1, partly: 1, notYet: 1 });
  });
});

describe("summary and notes", () => {
  it("does not end a sentence inside Next.js", () => {
    expect(
      twoSentences(
        "He covers React and TypeScript. He has not used Next.js or Remix yet. Third.",
      ),
    ).toBe(
      "He covers React and TypeScript. He has not used Next.js or Remix yet.",
    );
  });

  it("starts notes and the summary with a capital", () => {
    const result = enforceRules(
      {
        ...output([requirement({ note: "koristi Docker." })]),
        summary: "emin je student.",
      },
      evidence,
      "bs",
    );
    expect(result.requirements[0]?.note).toBe("Koristi Docker.");
    expect(result.summary).toBe("Emin je student.");
  });
});

describe("helpers", () => {
  it("recognises experience requirements in several languages", () => {
    for (const text of [
      "3+ years with Kubernetes",
      "5 years of experience",
      "Minimum 2 godine radnog iskustva",
      "Mehrjährige Berufserfahrung",
      "years of commercial experience",
    ]) {
      expect(asksForExperience(text), text).toBe(true);
    }
    for (const text of ["Java 21", "Spring Boot", "Student 3. godine"]) {
      expect(asksForExperience(text), text).toBe(false);
    }
  });

  it("clip leaves short text alone", () => {
    expect(clip("  short  text ", 20)).toBe("short text");
  });
});
