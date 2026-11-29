import type { ImageMetadata } from "astro";
import slotbookCalendar from "../assets/projects/slotbook-calendar.png";
import roomsplitBalances from "../assets/projects/roomsplit-balances.png";
import type { Localized } from "./types";

// Temporary home for project cards; moves to the projects content collection in phase 3.
export interface Project {
  slug: string;
  name: string;
  summary: Localized;
  stack: readonly string[];
  live: string;
  repo: string;
  image: ImageMetadata;
  imageAlt: Localized;
}

export const projects = {
  slotbook: {
    slug: "slotbook",
    name: "SlotBook",
    summary: {
      en: "Booking for reading rooms, gyms and office hours. The database itself rejects overlapping slots, even when two people click at the same moment.",
      bs: "Rezervacija termina za čitaonice, teretane i konsultacije. Preklapanje odbija sama baza, i kad dvoje kliknu u istom trenutku.",
    },
    stack: ["Spring Boot", "PostgreSQL", "React"],
    live: "https://slot-book-delta.vercel.app",
    repo: "https://github.com/eminahbabovich/SlotBook",
    image: slotbookCalendar,
    imageAlt: {
      en: "SlotBook week calendar for a reading room desk, with free and taken hourly slots and a booking ticket",
      bs: "SlotBook sedmični kalendar za sto u čitaonici, sa slobodnim i zauzetim terminima i kartom za rezervaciju",
    },
  },
  roomsplit: {
    slug: "roomsplit",
    name: "RoomSplit",
    summary: {
      en: "Shared expenses for roommates. It works out who owes whom and suggests the fewest payments to settle up.",
      bs: "Zajednički troškovi za cimere. Računa ko kome duguje i predlaže najmanje uplata do kvita.",
    },
    stack: ["Spring Boot", "PostgreSQL", "React"],
    live: "https://roomsplit-seven.vercel.app",
    repo: "https://github.com/eminahbabovich/roomsplit",
    image: roomsplitBalances,
    imageAlt: {
      en: "RoomSplit balances screen showing who owes whom and a single suggested payment",
      bs: "RoomSplit ekran balansa: ko kome duguje i jedna predložena uplata",
    },
  },
} as const satisfies Record<string, Project>;
