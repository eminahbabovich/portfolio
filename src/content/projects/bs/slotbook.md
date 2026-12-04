---
title: SlotBook
summary: Rezervacija termina za čitaonice, teretane i konsultacije. Preklapanje odbija sama baza, i kad dvoje kliknu u istom trenutku.
lead: SlotBook služi za rezervaciju stolova u čitaonici, treninga, sala za sastanke i konsultacija. Zamjenjuje dogovaranje porukama u grupi ili u tabeli, gdje se termini preklapaju i niko ne zna ko je šta uzeo. Svaka organizacija ima svoje resurse, osoblje, članove i vremensku zonu.
role: Radio sam sam, od backenda do deploya
started: 2026-11-10
finished: 2026-11-28
commitCount: 235
branch: slotbook
# Milestones checked against the SlotBook repo on GitHub: hash, diffstat and date as they are there.
commits:
  - {
      type: feat,
      message: "Baza odbija preklapanje rezervacija",
      section: tehnologije-i-zašto-baš-one,
      hash: 2b6d9e3aa9bef7f24ee32ec8c5336030e67cfab5,
      added: 146,
      removed: 0,
      date: 2026-11-14T07:51:15Z,
    }
  - {
      type: test,
      message: "Dvadeset istovremenih rezervacija, prolazi jedna",
      section: dvadeset-klikova-u-istoj-sekundi-jedan-termin,
      hash: b29346f60531907c82165e33b4cb7a3b130c5f15,
      added: 156,
      removed: 1,
      date: 2026-11-14T09:08:15Z,
    }
  - {
      type: feat,
      message: "Frontend uživo na Vercelu",
      section: tehnologije-i-zašto-baš-one,
      hash: 87afe22c61857a111ff02504e10807948f075c6a,
      added: 22,
      removed: 12,
      date: 2026-11-25T18:13:13Z,
    }
stack: [Spring Boot, PostgreSQL, React, Testcontainers]
live: https://slot-book-delta.vercel.app
repo: https://github.com/eminahbabovich/SlotBook
cover: ../../../assets/projects/slotbook-calendar.png
coverAlt: SlotBook sedmični kalendar za sto u čitaonici, sa slobodnim i zauzetim terminima i kartom za rezervaciju
architecture:
  - { part: React 19 + Vite, runsOn: Vercel }
  - { part: Spring Boot 4.1 API, runsOn: Render }
  - { part: PostgreSQL 17, runsOn: Neon }
order: 1
---

## Tehnologije i zašto baš one

Backend je Java 21 sa Spring Bootom 4.1 i PostgreSQL 17, a migracije vodi Flyway. PostgreSQL sam izabrao jer sam može odbiti preklapanje rezervacija, preko `EXCLUDE USING gist` constrainta. Provjera u Javi ne bi bila dovoljna, jer dva zahtjeva koja stignu u istom trenutku oba vide slobodan termin.

Testovi koriste JUnit i Testcontainers, pa idu na pravi PostgreSQL u Dockeru, ne na H2. Ovdje je to bitno, jer se greške koje su me zanimale vide samo na pravoj bazi. Backend ima 595 testova, frontend 337 Vitest testova i 9 Playwright testova koji idu kroz pravi backend i bazu. CI na svaki push pokreće testove i gitleaks nad cijelom git historijom.

Frontend je React 19 s Viteom. Vercel prosljeđuje `/api` backendu na Renderu, pa browser vidi jednu adresu.

## Najteži problemi

### Dvadeset klikova u istoj sekundi, jedan termin

`BookingIstovremenoApiTest` šalje 20 zahtjeva za isti termin kroz pravi HTTP server, u četiri runde. U svakoj prođe tačno jedan, a ostalih 19 dobije `409`. Prva verzija je padala u deadlock (`40P01`): PostgreSQL prvo upiše red pa tek onda traži sukobe, pa su dvije transakcije čekale jedna na drugu. Sad rezervacija prvo zaključa resurs. Bez locka je test znao proći i dvaput zaredom, zato ima četiri runde.

<!-- race -->

### Ljetno vrijeme ne pomjera termine

Radno vrijeme je lokalno, u zoni organizacije (`Europe/Sarajevo`), a termini su u bazi `TIMESTAMPTZ`. Pravilo "ponedjeljkom od 08:00" daje termin u 08:00 po satu na zidu i zimi (+01:00) i ljeti (+02:00). U noći kad se sat vraća, pravilo od 00 do 04 ima pet satnih termina, ne četiri. Kad sam za probu uzeo pomak zone za trenutak upita umjesto za datum termina, pala su sva četiri DST testa.

### Webhook koji je vraćao novac četiri puta

Stripe isti događaj zna poslati više puta, i to u isto vrijeme. `StripeWebhookApiTest` šalje pet istih dostava odjednom. U prvoj verziji je za ispravno plaćen termin novac vraćen četiri puta. Sad dostavu obradi tačno jedna, a ostale ništa ne mijenjaju.

![Ekran na vratima u SlotBooku: današnji termini po resursima i QR kod za rezervaciju s telefona](../../../assets/projects/slotbook-door-screen.png)

Admin može na vrata staviti tablet koji pokazuje današnje termine. Ko još nije član, skenira kod i rezerviše s telefona.

## Šta bih danas uradio drugačije

Testirao bih svaku vrstu obavijesti, ne samo onu s kojom sam počeo. `PushApiTest` je provjeravao push samo za ponudu s liste čekanja. Kad su stigle push obavijesti, podsjetnik je pravio jedan red za mail i po jedan za svaki browser, a stari indeks je dozvoljavao samo jedan red podsjetnika po rezervaciji. `sendReminders` je jedna transakcija, pa je jedan korisnik s uključenim obavijestima mogao oboriti podsjetnike za sve u tom krugu. Taj kod je bio na produkciji. Grešku sam našao tek kad je test za tekst podsjetnika pao na tom indeksu, a da li je tamo neki krug stvarno pao, ne znam.

Svaki e2e test bi dobio svoje podatke. Playwright test mi je jednom pao poslije 90 sekundi, jer sam izabrao termin koji je drugi test u istoj organizaciji već uzeo. Kod je bio dobar, test nije.
