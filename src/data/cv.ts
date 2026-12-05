import type { Localized } from "./types";

export interface CvEntry {
  /** A product name stays as it is; a description is translated. */
  title: string | Localized;
  /** What it is, after the title: "appointment booking platform". */
  kind?: Localized;
  /** A link shown after the title, without https://. */
  link?: string;
  period: Localized;
  /** A second line under the title: team, school, place. */
  context?: Localized;
  bullets: readonly Localized[];
  stack?: readonly string[];
}

export interface SkillGroup {
  name: Localized;
  /** Names of tools stay as they are; general terms are translated. */
  items: readonly (string | Localized)[];
}

/**
 * The CV page (/cv/) shows the same content as the PDF Emin made himself,
 * public/cv/emin-ahbabovic-cv.pdf. The PDF is English only and is offered in both
 * languages; when it changes, update this file and `updated` to match.
 */
export const cv = {
  updated: new Date("2026-12-05"),
  file: "/cv/emin-ahbabovic-cv.pdf",
  headline: {
    en: "Software Engineering Student · Java, Spring Boot & React",
    bs: "Student softverskog inženjerstva · Java, Spring Boot i React",
  } satisfies Localized,
  summary: {
    en: "Third-year Software Engineering student (GPA 8.8/10) who builds full-stack web apps with Spring Boot and React. My latest project, SlotBook, went from idea to a working booking platform in about three weeks. Fluent in English after a school year in the U.S. Looking for an internship where I can work on real code with an experienced team.",
    bs: "Student treće godine softverskog inženjerstva (prosjek 8,8/10) koji pravi full-stack web aplikacije sa Spring Bootom i Reactom. Moj zadnji projekat, SlotBook, je za otprilike tri sedmice od ideje postao platforma za rezervacije koja radi. Engleski tečno govorim nakon školske godine u SAD-u. Tražim praksu gdje mogu raditi na pravom kodu s iskusnim timom.",
  } satisfies Localized,
  projects: [
    {
      title: "SlotBook",
      kind: {
        en: "appointment booking platform",
        bs: "platforma za rezervaciju termina",
      },
      period: { en: "Nov 2026", bs: "nov. 2026." },
      bullets: [
        {
          en: "Full-stack app for booking appointments: Spring Boot REST API with a React frontend",
          bs: "Full-stack aplikacija za rezervaciju termina: Spring Boot REST API i React frontend",
        },
        {
          en: "Booking logic stops the same time slot from being booked twice, even when many users try to book it at once",
          bs: "Logika rezervacija ne dozvoljava da se isti termin rezerviše dvaput, ni kad ga mnogo korisnika pokuša rezervisati u istom trenutku",
        },
        {
          en: "AI chat assistant that helps customers find a free slot and book through conversation",
          bs: "AI chat asistent koji korisnicima pomaže da nađu slobodan termin i rezervišu ga kroz razgovor",
        },
      ],
      stack: ["Java", "Spring Boot", "React", "SQL"],
    },
    {
      title: "eSekretar",
      kind: { en: "student records system", bs: "evidencija studenata" },
      period: { en: "Nov 2026 – present", bs: "nov. 2026. – danas" },
      context: {
        en: "Team project for Student Center Zenica · 3 developers",
        bs: "Timski projekat za Studentski centar Zenica · 3 developera",
      },
      bullets: [
        {
          en: "Java desktop application built with a Waterfall process, with tasks planned and tracked in YouTrack",
          bs: "Java desktop aplikacija rađena po Waterfall procesu, sa zadacima planiranim i praćenim u YouTracku",
        },
        {
          en: "Building the students module: student and international student records, waiting list, transfers and dashboard",
          bs: "Pravim modul za studente: evidencija domaćih i stranih studenata, lista čekanja, premještaji i dashboard",
        },
        {
          en: "Wrote the business process analysis, user roles, use case diagram and use case descriptions for phase one",
          bs: "Za prvu fazu sam napisao analizu poslovnih procesa, korisničke uloge, dijagram slučajeva korištenja i njihove opise",
        },
      ],
      stack: ["Java", "Git", "YouTrack", "UML"],
    },
    {
      title: { en: "Portfolio website", bs: "Portfolio sajt" },
      link: "eminahbabovic.com",
      period: { en: "2026", bs: "2026." },
      bullets: [
        {
          en: "Personal developer site with my projects, live on my own domain",
          bs: "Lični developerski sajt s mojim projektima, uživo na mojoj domeni",
        },
      ],
      stack: ["Astro", "React", "TypeScript"],
    },
    {
      title: "RoomSplit",
      kind: {
        en: "shared expenses app",
        bs: "aplikacija za zajedničke troškove",
      },
      period: { en: "2026", bs: "2026." },
      bullets: [
        {
          en: "Web app for splitting bills between roommates, live at roomsplit-seven.vercel.app",
          bs: "Web aplikacija za dijeljenje računa među cimerima, uživo na roomsplit-seven.vercel.app",
        },
      ],
      stack: ["React", "Vercel"],
    },
  ] satisfies CvEntry[],
  education: [
    {
      title: {
        en: "BSc in Software Engineering",
        bs: "Bachelor softverskog inženjerstva",
      },
      period: { en: "2024 – present", bs: "2024. – danas" },
      context: {
        en: "Polytechnic Faculty, University of Zenica",
        bs: "Politehnički fakultet Univerziteta u Zenici",
      },
      bullets: [
        {
          en: "GPA 8.8 / 10 · Object-Oriented Programming: 10 / 10",
          bs: "Prosjek 8,8 / 10 · Objektno orijentisano programiranje: 10 / 10",
        },
        {
          en: "Relevant courses: Web Programming, E-Business, System and Network Administration",
          bs: "Bitni predmeti: Web programiranje, E-poslovanje, Administracija sistema i mreža",
        },
      ],
    },
    {
      title: { en: "YES Exchange Program", bs: "YES program razmjene" },
      period: { en: "2022 – 2023", bs: "2022. – 2023." },
      context: {
        en: "U.S. Department of State scholarship · Lee's Summit, Missouri, USA",
        bs: "Stipendija State Departmenta SAD-a · Lee's Summit, Missouri, SAD",
      },
      bullets: [
        {
          en: "A school year at a U.S. high school, living with a host family",
          bs: "Školska godina u američkoj srednjoj školi, uz život kod porodice domaćina",
        },
      ],
    },
    {
      title: { en: "High School Diploma", bs: "Srednja škola" },
      kind: { en: "Gymnasium", bs: "Gimnazija" },
      period: { en: "2024", bs: "2024." },
      context: {
        en: "Visoko, Bosnia and Herzegovina",
        bs: "Visoko, Bosna i Hercegovina",
      },
      bullets: [],
    },
  ] satisfies CvEntry[],
  skills: [
    {
      name: { en: "Languages", bs: "Jezici" },
      items: [
        "Java",
        "JavaScript",
        "TypeScript",
        "Python",
        "SQL",
        "HTML & CSS",
      ],
    },
    {
      name: { en: "Frameworks", bs: "Frameworci" },
      items: ["Spring Boot", "React", "Astro"],
    },
    {
      name: { en: "Tools", bs: "Alati" },
      items: ["Git", "GitHub", "Vercel", "YouTrack"],
    },
    {
      name: { en: "Concepts", bs: "Koncepti" },
      items: [
        "REST APIs",
        "OOP",
        { en: "Relational databases", bs: "Relacione baze podataka" },
        { en: "UML & use cases", bs: "UML i slučajevi korištenja" },
      ],
    },
  ] satisfies SkillGroup[],
} as const;
