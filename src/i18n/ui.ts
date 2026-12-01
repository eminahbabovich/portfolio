export const locales = ["en", "bs"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

const en = {
  "site.title": "Emin Ahbabović",
  "meta.home":
    "Software engineering student at PTF Zenica. See SlotBook and RoomSplit, two full-stack apps in React and Spring Boot, and download my CV.",
  "meta.projects":
    "SlotBook and RoomSplit: what each app does, how it is built and which problems were the hardest to solve.",
  "meta.about":
    "Who I am, what I study at the University of Zenica, which languages I speak and what kind of job I'm looking for.",
  "meta.cv":
    "My CV in English and Bosnian. Read it here or download it as a PDF.",
  "a11y.skipToContent": "Skip to content",
  // The language's own name, shown on the switch that leads to it.
  "lang.name": "English",

  "hero.role": "Software engineering student at PTF Zenica.",
  "hero.intro":
    "I build full-stack apps with React and Spring Boot, and I test the hard parts, like twenty people booking the same slot at once.",
  "status.open": "Open to internships and junior roles",
  "head.latest": "Latest public commit",
  "head.photo": "Photo of Emin Ahbabović",
  "branch.milestones": "Milestones",
  "branch.shipped": "{title} shipped",
  "commit.diffstat": "{added} lines added, {removed} removed",
  "theme.toLight": "Switch to light theme",
  "theme.toDark": "Switch to dark theme",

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
  "about.photo":
    "Emin Ahbabović with his arms crossed at a railing, red-roofed houses on a hillside behind him",
  "case.explains": "Explained in: {section}",
  "notFound.fatal": "fatal: page not found",
  "about.contact": "Get in touch",

  "cv.download": "Download PDF",
  "cv.updated": "Updated",
  "cv.summary": "Profile",
  "cv.projects": "Projects",
  "cv.skills": "Skills",

  "notFound.title": "Page not found",
  "notFound.lead": "The address may have a typo, or the page has moved.",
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
  "github.summary": "Contributions in the last six months: {count}",
  "github.latest": "Latest commit",
  "github.unavailable":
    "GitHub activity is not available right now. The code is still on GitHub.",
  "stack.title": "Stack",
  "stack.lead": "What I used where.",
  "stack.tech": "Technology",
  "stack.used": "used",
  "stack.unused": "not used",
  "history.title": "History",
  "history.commits.one": "{count} commit",
  "history.commits.few": "{count} commits",
  "history.commits.other": "{count} commits",
  "history.enrolled": "Started software engineering at PTF Zenica",
  "lately.title": "Lately",
  "lately.recent": "Latest public commits",
  "contact.available": "Open to internships, and I can start right away.",
  "contact.title": "Contact",
  "contact.lead": "The fastest way to reach me is email.",
  "contact.writeMessage": "Write a message",

  "form.title": "Send me a message",
  "form.lead":
    "About an internship, a job or one of my projects. I reply to the email you enter.",
  "form.name": "Name",
  "form.email": "Email",
  "form.message": "Message",
  "form.counter": "{count} of {max} characters",
  "form.honeypot": "Leave this field empty",
  "form.send": "Send message",
  "form.sending": "Sending…",
  "form.sent": "Message sent. I'll reply within a few days.",
  "form.turnstile": "Spam protection by Cloudflare Turnstile.",
  "form.privacy": "Cloudflare privacy policy",
  "form.error.name_missing": "Write your name.",
  "form.error.name_too_long": "Shorten the name to {max} characters.",
  "form.error.email_missing": "Write your email address, so I can reply.",
  "form.error.email_invalid":
    "The email address looks incomplete. Check it, for example name@example.com.",
  "form.error.message_missing": "Write a message.",
  "form.error.message_too_long": "Shorten the message to {max} characters.",
  "form.error.invalid_request":
    "Some fields need fixing. The messages are under them.",
  "form.error.rate_limited":
    "Several messages came from your network in the last minute. Wait a minute and send again.",
  "form.error.turnstile_failed":
    "The spam check did not pass. Reload the page and send again.",
  "form.error.not_configured":
    "The form is not set up yet. Email me at {email} instead.",
  "form.error.send_failed":
    "The message was not sent. Email me at {email} instead.",
  "form.error.network":
    "The server did not answer. Check your connection and send again.",
  "chat.fallback": "The assistant is resting for today. Email me instead.",
  "chat.error.rate_limited":
    "Several questions came from your network in the last minute. Wait a minute and ask again.",
  "chat.error.turnstile_failed":
    "The spam check did not pass. Reload the page and ask again.",
  "chat.error.question_too_long": "Shorten the question to {max} characters.",
  "chat.error.invalid_request":
    "The question did not arrive in one piece. Reload the page and ask again.",
  "ask.inputLabel": "Your question",
  "ask.placeholder": "Ask a question",
  "ask.send": "Ask",
  "chat.close": "Close the assistant",
  "chat.writing": "The assistant is writing…",
  "chat.you": "You",
  "chat.assistant": "Assistant",
  "chat.disclaimer": "AI can make mistakes. For anything important, email me.",
  "chat.error.network":
    "The assistant did not answer. Check your connection and ask again.",
  "now.title": "Now",

  "palette.open": "Quick actions",
  "palette.shortcut": "Ctrl K",
  "palette.shortcutMac": "⌘ K",
  "palette.label": "Quick actions",
  "palette.placeholder": "Type a page, project or action",
  "palette.empty": "Nothing matches. Try a page name or CV.",
  "palette.keys.move": "move",
  "palette.keys.open": "open",
  "palette.keys.close": "close",
  "palette.pages": "Pages",
  "palette.actions": "Actions",
  "palette.profiles": "Profiles",
  "palette.switchLanguage": "Read this page in Bosnian",
  "palette.languageWord": "language",
  "palette.themeWord": "theme",
  "palette.themeLight": "Switch to light theme",
  "palette.themeDark": "Switch to dark theme",
  "palette.themeSystem": "Follow the system theme",
  "palette.github": "Open GitHub profile",
  "palette.linkedin": "Open LinkedIn profile",
  "toast.themeLight": "Switched to light theme",
  "toast.themeDark": "Switched to dark theme",
  "toast.themeSystem": "Following the system theme",
  "toast.copyBlocked": "Your browser blocked copying. The address is",

  "palette.terminal": "Open terminal",
  "terminal.label": "Terminal",
  "terminal.greeting":
    "Type help to see the commands. Esc closes the terminal.",
  "terminal.prompt": "guest:~$",
  "terminal.input": "Command",
  "terminal.close": "Close terminal",
  "terminal.helpTitle": "Commands:",
  "terminal.help.help": "List the commands",
  "terminal.help.whoami": "Who I am, in short",
  "terminal.help.projects": "What I built",
  "terminal.help.open": "Open a case study",
  "terminal.help.cv": "Download my CV",
  "terminal.help.contact": "How to reach me",
  "terminal.help.stack": "What I work with",
  "terminal.help.lang": "Read this page in another language",
  "terminal.help.theme": "Switch the theme",
  "terminal.help.ask": "Ask the AI assistant about my work",
  "terminal.help.clear": "Clear the screen",
  "terminal.help.exit": "Close the terminal",
  "terminal.projectsHint": "Open one with: open {slug}",
  "terminal.cvDownloading": "Downloading my CV as a PDF.",
  "terminal.notFound":
    "command not found: {name}. Type help to see the commands.",
  "terminal.openUsage": "Usage: open <project>. Type projects to see them.",
  "terminal.unknownProject":
    "There is no project called {name}. Try one of: {list}.",
  "terminal.opening": "Opening {name}…",
  "terminal.langUsage": "Usage: lang en or lang bs.",
  "terminal.langSame": "You are already reading this page in that language.",
  "terminal.langUnavailable": "This page exists in one language only.",
  "terminal.themeUsage": "Usage: theme, or theme light, dark or system.",
  "terminal.askUsage":
    "Usage: ask <question>, for example: ask what did you build with Spring Boot?",
  "terminal.askOpening": "Opening the assistant with your question.",
  "terminal.sudo": "Nice try. Guests can't use sudo here.",
  "terminal.rm": "Permission denied. This site stays up.",
  "terminal.coffee": "Error 418: I'm a teapot.",
} as const;

type UiKey = keyof typeof en;

// Every locale must define every key; a missing translation is a type error.
export const ui: Record<Locale, Record<UiKey, string>> = {
  en,
  bs: {
    "site.title": "Emin Ahbabović",
    "meta.home":
      "Student softverskog inženjerstva na PTF-u u Zenici. Pogledaj SlotBook i RoomSplit, dvije full-stack aplikacije u Reactu i Spring Bootu, i preuzmi moj CV.",
    "meta.projects":
      "SlotBook i RoomSplit: šta koja aplikacija radi, kako je napravljena i koji su problemi bili najteži.",
    "meta.about":
      "Ko sam, šta studiram na Univerzitetu u Zenici, koje jezike govorim i kakav posao tražim.",
    "meta.cv":
      "Moj CV na engleskom i bosanskom. Možeš ga pročitati ovdje ili preuzeti kao PDF.",
    "a11y.skipToContent": "Preskoči na sadržaj",
    "lang.name": "Bosanski",

    "hero.role": "Student softverskog inženjerstva na PTF-u u Zenici.",
    "hero.intro":
      "Pravim full-stack aplikacije u Reactu i Spring Bootu i testiram ono teže, recimo kad dvadeset ljudi u istoj sekundi uzima isti termin.",
    "status.open": "Otvoren za praksu i junior poziciju",
    "head.latest": "Zadnji javni commit",
    "head.photo": "Fotografija Emina Ahbabovića",
    "branch.milestones": "Prekretnice",
    "branch.shipped": "{title} isporučen",
    "commit.diffstat": "dodano linija: {added}, obrisano: {removed}",
    "theme.toLight": "Prebaci na svijetlu temu",
    "theme.toDark": "Prebaci na tamnu temu",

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
    "about.photo":
      "Emin Ahbabović prekrštenih ruku pored ograde, iza njega kuće s crvenim krovovima na brdu",
    "case.explains": "Objašnjeno u: {section}",
    "notFound.fatal": "fatal: stranica nije pronađena",
    "about.contact": "Javi mi se",

    "cv.download": "Preuzmi PDF",
    "cv.updated": "Ažurirano",
    "cv.summary": "Profil",
    "cv.projects": "Projekti",
    "cv.skills": "Vještine",

    "notFound.title": "Stranica ne postoji",
    "notFound.lead":
      "Možda je adresa pogrešno upisana ili je stranica premještena.",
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
    "github.summary": "Doprinosi u zadnjih šest mjeseci: {count}",
    "github.latest": "Zadnji commit",
    "github.unavailable":
      "GitHub aktivnost trenutno nije dostupna. Kod je i dalje na GitHubu.",
    "stack.title": "Tehnologije",
    "stack.lead": "Šta sam gdje koristio.",
    "stack.tech": "Tehnologija",
    "stack.used": "korišteno",
    "stack.unused": "nije korišteno",
    "history.title": "Historija",
    "history.commits.one": "{count} commit",
    "history.commits.few": "{count} commita",
    "history.commits.other": "{count} commitova",
    "history.enrolled": "Upisao softversko inženjerstvo na PTF-u u Zenici",
    "lately.title": "Nedavno",
    "lately.recent": "Zadnji javni commitovi",
    "contact.available": "Otvoren sam za praksu i mogu početi odmah.",
    "contact.title": "Kontakt",
    "contact.lead": "Najbrže ćeš me dobiti mailom.",
    "contact.writeMessage": "Napiši poruku",

    "form.title": "Pošalji mi poruku",
    "form.lead":
      "Za praksu, posao ili pitanje o nekom projektu. Odgovaram na email koji upišeš.",
    "form.name": "Ime",
    "form.email": "Email",
    "form.message": "Poruka",
    "form.counter": "{count} od {max} znakova",
    "form.honeypot": "Ovo polje ostavi prazno",
    "form.send": "Pošalji poruku",
    "form.sending": "Šaljem…",
    "form.sent": "Poruka je poslana. Odgovaram u roku od nekoliko dana.",
    "form.turnstile": "Zaštitu od spama radi Cloudflare Turnstile.",
    "form.privacy": "Cloudflare pravila privatnosti",
    "form.error.name_missing": "Upiši svoje ime.",
    "form.error.name_too_long": "Skrati ime na {max} znakova.",
    "form.error.email_missing": "Upiši email adresu, da ti mogu odgovoriti.",
    "form.error.email_invalid":
      "Email adresa izgleda nepotpuno. Provjeri je, npr. ime@primjer.com.",
    "form.error.message_missing": "Napiši poruku.",
    "form.error.message_too_long": "Skrati poruku na {max} znakova.",
    "form.error.invalid_request":
      "Neka polja treba ispraviti. Poruke su ispod njih.",
    "form.error.rate_limited":
      "S tvoje mreže je u zadnjoj minuti stiglo više poruka. Sačekaj minutu pa pošalji ponovo.",
    "form.error.turnstile_failed":
      "Provjera protiv spama nije prošla. Osvježi stranicu i pošalji ponovo.",
    "form.error.not_configured":
      "Forma još nije podešena. Piši mi direktno na {email}.",
    "form.error.send_failed":
      "Poruka nije poslana. Piši mi direktno na {email}.",
    "form.error.network":
      "Server nije odgovorio. Provjeri internet i pošalji ponovo.",
    "chat.fallback": "Asistent se danas odmara. Piši mi mailom.",
    "chat.error.rate_limited":
      "S tvoje mreže je u zadnjoj minuti stiglo više pitanja. Sačekaj minutu pa pitaj ponovo.",
    "chat.error.turnstile_failed":
      "Provjera protiv spama nije prošla. Osvježi stranicu i pitaj ponovo.",
    "chat.error.question_too_long": "Skrati pitanje na {max} znakova.",
    "chat.error.invalid_request":
      "Pitanje nije stiglo cijelo. Osvježi stranicu i pitaj ponovo.",
    "ask.inputLabel": "Tvoje pitanje",
    "ask.placeholder": "Postavi pitanje",
    "ask.send": "Pitaj",
    "chat.close": "Zatvori asistenta",
    "chat.writing": "Asistent piše…",
    "chat.you": "Ti",
    "chat.assistant": "Asistent",
    "chat.disclaimer": "AI može pogriješiti. Za sve važno piši mi mailom.",
    "chat.error.network":
      "Asistent nije odgovorio. Provjeri internet i pitaj ponovo.",
    "now.title": "Trenutno",

    "palette.open": "Brze akcije",
    "palette.shortcut": "Ctrl K",
    "palette.shortcutMac": "⌘ K",
    "palette.label": "Brze akcije",
    "palette.placeholder": "Upiši stranicu, projekat ili akciju",
    "palette.empty": "Nema rezultata. Probaj ime stranice ili CV.",
    "palette.keys.move": "kretanje",
    "palette.keys.open": "otvori",
    "palette.keys.close": "zatvori",
    "palette.pages": "Stranice",
    "palette.actions": "Akcije",
    "palette.profiles": "Profili",
    "palette.switchLanguage": "Pročitaj ovu stranicu na engleskom",
    "palette.languageWord": "jezik",
    "palette.themeWord": "tema",
    "palette.themeLight": "Prebaci na svijetlu temu",
    "palette.themeDark": "Prebaci na tamnu temu",
    "palette.themeSystem": "Prati temu sistema",
    "palette.github": "Otvori GitHub profil",
    "palette.linkedin": "Otvori LinkedIn profil",
    "toast.themeLight": "Prebačeno na svijetlu temu",
    "toast.themeDark": "Prebačeno na tamnu temu",
    "toast.themeSystem": "Tema prati sistem",
    "toast.copyBlocked": "Browser nije dozvolio kopiranje. Adresa je",

    "palette.terminal": "Otvori terminal",
    "terminal.label": "Terminal",
    "terminal.greeting": "Upiši help da vidiš komande. Esc zatvara terminal.",
    "terminal.prompt": "gost:~$",
    "terminal.input": "Komanda",
    "terminal.close": "Zatvori terminal",
    "terminal.helpTitle": "Komande:",
    "terminal.help.help": "Spisak komandi",
    "terminal.help.whoami": "Ko sam, ukratko",
    "terminal.help.projects": "Šta sam napravio",
    "terminal.help.open": "Otvori detalje projekta",
    "terminal.help.cv": "Preuzmi moj CV",
    "terminal.help.contact": "Kako da me kontaktiraš",
    "terminal.help.stack": "S čim radim",
    "terminal.help.lang": "Pročitaj ovu stranicu na drugom jeziku",
    "terminal.help.theme": "Promijeni temu",
    "terminal.help.ask": "Pitaj AI asistenta o mom radu",
    "terminal.help.clear": "Očisti ekran",
    "terminal.help.exit": "Zatvori terminal",
    "terminal.projectsHint": "Otvori jedan s: open {slug}",
    "terminal.cvDownloading": "Preuzimam moj CV kao PDF.",
    "terminal.notFound":
      "komanda ne postoji: {name}. Upiši help da vidiš komande.",
    "terminal.openUsage":
      "Upotreba: open <projekat>. Upiši projects da ih vidiš.",
    "terminal.unknownProject": "Nema projekta {name}. Probaj neki od: {list}.",
    "terminal.opening": "Otvaram {name}…",
    "terminal.langUsage": "Upotreba: lang en ili lang bs.",
    "terminal.langSame": "Ovu stranicu već čitaš na tom jeziku.",
    "terminal.langUnavailable": "Ova stranica postoji samo na jednom jeziku.",
    "terminal.themeUsage": "Upotreba: theme, ili theme light, dark ili system.",
    "terminal.askUsage":
      "Upotreba: ask <pitanje>, npr. ask šta si napravio u Spring Bootu?",
    "terminal.askOpening": "Otvaram asistenta s tvojim pitanjem.",
    "terminal.sudo": "Dobar pokušaj. Gost ovdje ne može koristiti sudo.",
    "terminal.rm": "Pristup odbijen. Sajt ostaje gdje je.",
    "terminal.coffee": "Greška 418: ja sam čajnik.",
  },
};

export type { UiKey };

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
