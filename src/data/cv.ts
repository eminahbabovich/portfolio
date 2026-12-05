import type { Locale } from "../i18n/ui";
import type { Localized } from "./types";

export interface SkillGroup {
  name: Localized;
  items: readonly string[];
}

/**
 * The CV is rendered as a page (/cv/) and printed to PDF from that page with
 * `npm run cv:pdf`, so the website and the PDF never drift apart.
 */
export const cv = {
  /** Change this whenever the CV content changes, then run `npm run cv:pdf`. */
  updated: new Date("2026-12-05"),
  files: {
    en: "/cv/emin-ahbabovic-cv-en.pdf",
    bs: "/cv/emin-ahbabovic-cv-bs.pdf",
  } satisfies Record<Locale, string>,
  headline: {
    en: "Software engineering student · full-stack with Spring Boot and React",
    bs: "Student softverskog inženjerstva · full-stack sa Spring Bootom i Reactom",
  } satisfies Localized,
  summary: {
    en: "Third-year student who builds and deploys complete web apps: Java and Spring Boot on the backend, PostgreSQL, React on the frontend. I test the parts that usually break, like concurrent bookings, time zones and money. Looking for an internship or a junior position, remote or on site.",
    bs: "Student treće godine koji pravi i pušta u rad cijele web aplikacije: Java i Spring Boot na backendu, PostgreSQL, React na frontendu. Testiram dijelove koji obično pucaju, kao istovremene rezervacije, vremenske zone i novac. Tražim praksu ili junior poziciju, remote ili u firmi.",
  } satisfies Localized,
  /** Bullet points per project slug; title, dates, stack and links come from the projects collection. */
  highlights: {
    slotbook: {
      en: [
        "PostgreSQL itself rejects overlapping bookings (EXCLUDE constraint). A test sends 20 simultaneous requests for one slot and exactly one succeeds.",
        "Opening hours follow each organisation's time zone, so daylight saving time never moves a slot. Tests cover both clock changes.",
        "Stripe payments with webhooks that are safe to deliver twice, waiting lists, QR check-in, email and push notifications.",
        "595 backend tests against a real PostgreSQL (Testcontainers), 337 Vitest and 9 Playwright tests, CI with gitleaks.",
      ],
      bs: [
        "Preklapanje rezervacija odbija sam PostgreSQL (EXCLUDE constraint). Test šalje 20 istovremenih zahtjeva za isti termin i prođe tačno jedan.",
        "Radno vrijeme prati vremensku zonu organizacije, pa ljetno vrijeme ne pomjera termine. Testovi pokrivaju obje promjene sata.",
        "Plaćanje preko Stripea s webhookovima koji smiju stići dvaput, lista čekanja, QR potvrda dolaska, mail i push obavijesti.",
        "595 backend testova na pravom PostgreSQL-u (Testcontainers), 337 Vitest i 9 Playwright testova, CI s gitleaksom.",
      ],
    },
    roomsplit: {
      en: [
        "Splits money in whole cents, so the shares always add up to the total. Amounts are never rounded silently.",
        "Finds the minimum number of settle-up payments with an exact dynamic-programming algorithm, checked against an independent solver on 400 random cases.",
        "Spring Security with JWT, Flyway migrations, a multi-stage Docker image, deployed on Render, Neon and Vercel.",
      ],
      bs: [
        "Novac dijeli u feninzima, pa je zbir dijelova uvijek jednak ukupnom iznosu. Iznosi se nikad ne zaokružuju tiho.",
        "Nalazi najmanji broj uplata za poravnanje tačnim algoritmom (dinamičko programiranje), provjerenim protiv nezavisnog rješenja na 400 nasumičnih primjera.",
        "Spring Security s JWT-om, Flyway migracije, multi-stage Docker slika, deploy na Render, Neon i Vercel.",
      ],
    },
    portfolio: {
      en: [
        "Prerendered pages and an API in one Cloudflare Worker, 12 KB of JavaScript on the home page, in English and Bosnian.",
        "AI assistant and job ad comparison; the server drops any claim without real evidence. 245 unit and 175 e2e tests.",
      ],
      bs: [
        "Unaprijed generisane stranice i API u jednom Cloudflare Workeru, 12 KB JavaScripta na početnoj, na engleskom i bosanskom.",
        "AI asistent i poređenje s oglasom; server izbaci svaku tvrdnju bez pravog dokaza. 245 unit i 175 e2e testova.",
      ],
    },
  } satisfies Record<string, Record<Locale, readonly string[]>>,
  skills: [
    {
      name: { en: "Backend", bs: "Backend" },
      items: [
        "Java 21",
        "Spring Boot",
        "Spring Security (JWT)",
        "JPA / Hibernate",
        "Flyway",
      ],
    },
    {
      name: { en: "Frontend", bs: "Frontend" },
      items: [
        "React",
        "JavaScript",
        "TypeScript",
        "CSS",
        "Tailwind CSS",
        "Astro",
      ],
    },
    {
      name: { en: "Data", bs: "Baze" },
      items: ["PostgreSQL", "SQL"],
    },
    {
      name: { en: "Testing", bs: "Testiranje" },
      items: ["JUnit 5", "Testcontainers", "MockMvc", "Vitest", "Playwright"],
    },
    {
      name: { en: "Tools and hosting", bs: "Alati i hosting" },
      items: [
        "Git",
        "GitHub Actions",
        "Docker",
        "Vercel",
        "Render",
        "Neon",
        "Cloudflare Workers",
      ],
    },
    {
      name: { en: "Also", bs: "Još" },
      items: ["Python"],
    },
  ] satisfies SkillGroup[],
} as const;
