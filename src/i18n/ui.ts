export const locales = ["en", "bs"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

const en = {
  "site.title": "Emin Ahbabović",
  "a11y.skipToContent": "Skip to content",
  // The language's own name, shown on the switch that leads to it.
  "lang.name": "English",

  "hero.role": "Software engineering student at PTF Zenica.",
  "hero.intro":
    "I build full-stack apps with React and Spring Boot, and I test the hard parts, like twenty people booking the same slot at once.",
  "status.open": "Open to internships and junior roles",

  "action.downloadCv": "Download CV",
  "action.askAboutMe": "Ask about me",
  "action.copyEmail": "Copy email",
  "toast.emailCopied": "Email copied",
  "toast.emailSelected": "Email selected. Copy it with Ctrl+C or ⌘C.",

  "nav.label": "Main",
  "nav.home": "Home",
  "nav.projects": "Projects",
  "nav.about": "About",
  "nav.cv": "CV",

  "about.title": "About",
  "about.education": "Education",
  "about.languages": "Languages",
  "about.lookingFor": "Looking for",
  "about.basedIn": "Based in",
  "about.timeline": "Timeline",
  "about.thisSite": "This site",
  "about.contact": "Get in touch",

  "cv.download": "Download PDF",
  "cv.updated": "Updated",
  "cv.summary": "Profile",
  "cv.projects": "Projects",
  "cv.skills": "Skills",

  "notFound.title": "Page not found",
  "notFound.lead": "The address may have a typo, or the page has moved.",
  "notFound.shell": "no such file or directory",
  "notFound.home": "Go to the home page",

  "projects.title": "Projects",
  "projects.lead": "What I built, how it works and what was hard about it.",

  "project.caseStudy": "Case study",
  "project.live": "Live demo",
  "project.code": "Code on GitHub",
  "project.stack": "Built with",
  "case.role": "Role",
  "case.period": "Built",
  "case.commits": "Commits",
  "case.architecture": "How a request travels",
  "case.allProjects": "All projects",

  "clock.title": "Local time",
  "cv.title": "CV",
  "cv.otherLanguage": "Bosnian version",

  "ask.title": "Ask about my work",
  "ask.hint": "An AI assistant answers from what I wrote about my projects.",
  "ask.q1": "What did Emin build with Spring Boot?",
  "ask.q2": "Is he available for an internship?",
  "ask.q3": "What languages does he speak?",

  "github.title": "GitHub",
  "github.lead": "Code for SlotBook, RoomSplit and this site.",
  "stack.title": "Stack",
  "contact.title": "Contact",
  "contact.lead": "The fastest way to reach me is email.",
  "now.title": "Now",
} as const;

type UiKey = keyof typeof en;

// Every locale must define every key; a missing translation is a type error.
export const ui: Record<Locale, Record<UiKey, string>> = {
  en,
  bs: {
    "site.title": "Emin Ahbabović",
    "a11y.skipToContent": "Preskoči na sadržaj",
    "lang.name": "Bosanski",

    "hero.role": "Student softverskog inženjerstva na PTF-u u Zenici.",
    "hero.intro":
      "Pravim full-stack aplikacije u Reactu i Spring Bootu i testiram ono teže, recimo kad dvadeset ljudi u istoj sekundi uzima isti termin.",
    "status.open": "Otvoren za praksu i junior poziciju",

    "action.downloadCv": "Preuzmi CV",
    "action.askAboutMe": "Pitaj o meni",
    "action.copyEmail": "Kopiraj email",
    "toast.emailCopied": "Email kopiran",
    "toast.emailSelected": "Email je označen. Kopiraj ga s Ctrl+C ili ⌘C.",

    "nav.label": "Glavna navigacija",
    "nav.home": "Početna",
    "nav.projects": "Projekti",
    "nav.about": "O meni",
    "nav.cv": "CV",

    "about.title": "O meni",
    "about.education": "Obrazovanje",
    "about.languages": "Jezici",
    "about.lookingFor": "Tražim",
    "about.basedIn": "Gdje sam",
    "about.timeline": "Hronologija",
    "about.thisSite": "Ovaj sajt",
    "about.contact": "Javi mi se",

    "cv.download": "Preuzmi PDF",
    "cv.updated": "Ažurirano",
    "cv.summary": "Profil",
    "cv.projects": "Projekti",
    "cv.skills": "Vještine",

    "notFound.title": "Stranica ne postoji",
    "notFound.lead":
      "Možda je adresa pogrešno upisana ili je stranica premještena.",
    "notFound.shell": "no such file or directory",
    "notFound.home": "Idi na početnu",

    "projects.title": "Projekti",
    "projects.lead": "Šta sam napravio, kako radi i šta je bilo najteže.",

    "project.caseStudy": "Detalji projekta",
    "project.live": "Demo uživo",
    "project.code": "Kod na GitHubu",
    "project.stack": "Napravljeno sa",
    "case.role": "Uloga",
    "case.period": "Rađeno",
    "case.commits": "Commitova",
    "case.architecture": "Put jednog zahtjeva",
    "case.allProjects": "Svi projekti",

    "clock.title": "Lokalno vrijeme",
    "cv.title": "CV",
    "cv.otherLanguage": "Verzija na engleskom",

    "ask.title": "Pitaj o mom radu",
    "ask.hint":
      "AI asistent odgovara na osnovu onoga što sam napisao o svojim projektima.",
    "ask.q1": "Šta je Emin napravio u Spring Bootu?",
    "ask.q2": "Je li slobodan za praksu?",
    "ask.q3": "Koje jezike govori?",

    "github.title": "GitHub",
    "github.lead": "Kod za SlotBook, RoomSplit i ovaj sajt.",
    "stack.title": "Tehnologije",
    "contact.title": "Kontakt",
    "contact.lead": "Najbrže ćeš me dobiti mailom.",
    "now.title": "Trenutno",
  },
};

export type { UiKey };

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
