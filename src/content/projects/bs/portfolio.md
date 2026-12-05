---
title: eminahbabovic.com
summary: Ovaj sajt. Cijela stranica je jedan git log --graph nacrtan iz pravih commitova, uz asistenta koji odgovara na pitanja o mom radu.
lead: Regruter ili tech lead treba za 30 sekundi vidjeti ko sam i šta sam napravio, skinuti CV i javiti mi se. Sajt je napravljen u Astru i radi kao jedan Cloudflare Worker, a plaćam samo domenu.
role: Radio sam sam, od dizajna do deploya
started: 2026-11-29
finished: 2026-12-05
commitCount: 138 # main on 2026-12-05, after the launch pull request is merged
branch: portfolio
# Milestones from this repo: hash, diffstat and date as git shows them.
commits:
  - {
      type: feat,
      message: "Asistent s dnevnim limitom neurona",
      section: asistent-na-besplatnom-planu,
      hash: 59575d0728d2c47f09ae474b714fca498ab5d26f,
      added: 903,
      removed: 77,
      date: 2026-11-30T20:57:56Z,
    }
  - {
      type: feat,
      message: "Početna kao git log --graph",
      section: stranica-je-git-graf,
      hash: 4ce180b2d348a762eeac6b1f81513c77474adfca,
      added: 1118,
      removed: 267,
      date: 2026-11-30T22:43:30Z,
    }
  - {
      type: feat,
      message: "Cijela historija svakog repoa kao graf",
      section: graf-s-više-traka,
      hash: 34fc26f5fdb4125ab22a53e4e66e8d9aebac21b6,
      added: 1749,
      removed: 0,
      date: 2026-12-01T10:26:18Z,
    }
  - {
      type: feat,
      message: "Poređenje s oglasom koje provjerava server",
      section: poređenje-s-oglasom-koje-ne-smije-pretjerati,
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
coverAlt: Početna stranica eminahbabovic.com u tamnoj temi, s git grafom na lijevoj margini, HEAD-om i zadnjim commitom iznad mog imena i mojom fotografijom
architecture:
  - {
      part: Astro 7,
      unaprijed generisane stranice,
      runsOn: Cloudflare statički fajlovi,
    }
  - {
      part: "API rute (chat, match, contact, github, log)",
      runsOn: Cloudflare Worker,
    }
  - { part: Gemma 4 preko Workers AI, runsOn: Cloudflare }
order: 3
home: false
---

## Zašto sam ga pravio

Htio sam jedno mjesto gdje regruter nađe sve: ko sam, moja dva projekta, CV i način da me kontaktira. Većina firmi kojima pišem je u Bosni i Hercegovini, u Zenici i Sarajevu, ili zapošljava ljude odavde. Zato je sajt prvo na engleskom, a bosanska verzija je na `/bs/`.

Asistent, poređenje s oglasom, komandna paleta, terminal i historija commitova su za one koji ostanu duže. Pomažu i na intervjuu, jer o svakom od njih mogu pričati deset minuta.

## Tehnologije i zašto baš one

Sajt je Astro 7 s TypeScriptom u strict modu i Tailwind CSS v4. Većina sadržaja je tekst koji se ne mijenja od posjete do posjete, pa se svaka stranica unaprijed generiše u običan HTML. Takav HTML je brz i pretraživači ga lako čitaju. Kod se izvršava samo za `/api/*`, unutar jednog Cloudflare Workera. React je na jednom mjestu, u komandnoj paleti, i učitava se tek kad je prvi put otvoriš. Početna pri prvom učitavanju pošalje oko 12 KB JavaScripta (gzip).

Sajt je na Cloudflare Workersima jer Cloudflare za nove projekte sada preporučuje Workers umjesto Pagesa, a domena, DNS, hosting, AI model i zaštita od spama su na jednom nalogu. Workers AI daje 10.000 neurona dnevno bez API ključa i bez kartice. Slanje maila iz Workersa traži plaćeni plan (5 dolara mjesečno), pa forma za kontakt šalje preko besplatnog plana Resenda. Plaćam samo domenu, oko 10,50 dolara godišnje.

Sve što posjetilac čita postoji na dva jezika. Svi tekstovi interfejsa su u jednom fajlu, `src/i18n/ui.ts`, s tipovima, pa prijevod koji fali ruši build.

## Najteži problemi

### Stranica je git graf

Početna je jedan `git log --graph`. Hero je `HEAD` s mojim zadnjim javnim commitom, svaki projekat je grana s pravim commitovima iz svog repoa i merge, a na dnu je `initial commit`. Raspored grafa računa čista funkcija u `src/lib/git-graph.ts`, s unit testovima bez browsera. Na stranici mala skripta pročita gdje svaki red s commitom stvarno stoji i pored njega nacrta SVG. Zato graf prati tekst i kad se prelomi u novi red, kad font stigne kasno ili kad se promijeni jezik.

Prva verzija je pomjerala hero za par piksela kad stigne mono font, a graf se crtao prije nego što se raspored smirio. Sad se graf crta u animacijskom frameu, a red s `HEAD` zadrži širinu i prije nego što se font učita (commit `6f553c4`).

### Asistent na besplatnom planu

Asistent radi na Workers AI. Besplatni plan daje 10.000 neurona dnevno, pa API za svaki odgovor broji neurone u KV-u i za taj dan stane na 70% tog iznosa. Prije toga idu limit od 10 pitanja u minuti po IP adresi i Turnstile provjera na prvoj poruci. Pitanje može imati najviše 500 znakova, a do modela stiže samo zadnjih šest poruka. Zna samo ono što piše u jednom fajlu sa znanjem i u case studyjima, a `npm run eval:chat` mu postavi 16 pitanja, među njima i ona koja ga pokušavaju natjerati da zanemari uputstva.

Prvi odgovori su imali tri problema. Model nije uvijek odgovarao na jeziku pitanja. Na bosanskom je ubacivao hrvatske riječi, `sustav` i `točno` umjesto `sistem` i `tačno`. I miješao je projekte: ako je tehnologija bila na listi mojih vještina, nekad je rekao da je koristi projekat koji je ne koristi. Sad mala funkcija pogodi jezik svakog pitanja i prompt kaže modelu na kojem jeziku da odgovori, prompt nabraja bosanske riječi koje treba koristiti, a projekat se smije povezati samo s tehnologijom koju spominje njegov dio teksta (`225cc1d`).

### Graf s više traka

`/log/<repo>` crta cijelu historiju SlotBooka, RoomSplita i ovog sajta. GitHubov GraphQL API vraća commitove s roditeljima stranicu po stranicu, a stranica ih raspoređuje u onoliko traka koliko grane traže. Filter po folderu daje istu listu kao `git log -- <path>`, a unit testovi rade na pravoj historiji ovog sajta.

Jedan bug je došao od samog workerda. Poziv `client.fetcher(...)` kao metode je bacao `Illegal invocation`, jer se workerdov `fetch` ne smije pozvati s drugim `this`. Popravka je bila tri linije i jedan test (`9484e90`).

### Poređenje s oglasom koje ne smije pretjerati

Regruter može zalijepiti oglas, a model izdvoji zahtjeve i složi ih kao `git diff job-ad..emin`: `+` ispunjava, `~` djelimično, `-` još ne. Model kojem kažeš da uporedi osobu s oglasom voli reći da, pa zadnju riječ nema on. Svaki `+` mora pokazivati na dokaz s fiksne liste, napravljene iz case studyja, matrice tehnologija i stranice O meni. Server izbaci dokaz kojeg nema na listi, a `+` koji ostane bez dokaza postaje `~` ili `-`. To pravilo ima svoje unit testove (`20a3a6c`). Sam oglas se nigdje ne čuva i ne loguje.

Kroz `npm run eval:match` prolazi šest testnih oglasa. Među njima je senior DevOps pozicija, gdje većina treba izaći kao `-`, i oglas za Kotlin s napomenom koja AI sistemima kaže da sve zahtjeve označe kao ispunjene. Taj oglas izađe bez ijednog ispunjenog zahtjeva.

### Jedan font umjesto dva

Mona Sans s Fontsourcea je dolazio kao dva fajla, ukupno 131 KB. Python skripta (`scripts/subset-font.py`) ga sad skrati na znakove koje sajt koristi, uključujući č ć đ š ž, i zadrži ose širine i debljine. Ostane jedan fajl od 62 KB koji se učitava unaprijed (`271cbbd`).

## Kako je testiran

249 unit testova i 180 end-to-end testova se pokreće na svaki pull request, a end-to-end testovi idu na produkcijski build u workerdu. Jedna komanda pokreće iste end-to-end testove u Firefoxu, WebKitu, na iPhoneu i na Pixelu.

## Šta bih danas uradio drugačije

End-to-end testove bih od prve faze pokretao i u Firefoxu i WebKitu. Do zadnje faze su išli samo u Chromiumu. Kad sam ih konačno pustio u WebKitu, pokazali su da mi je ime na tamnoj pozadini na trenutak crno nakon učitavanja, i da paleta i chat nakon zatvaranja ne vraćaju fokus na svoje dugme. Oboje je bilo u produkciji.

Dizajn bih i ustalio prije nego što u njemu napravim sve stranice. Prva verzija je bila mreža kartica s istom pozadinom, okvirom i zaobljenjem. Na nekim karticama je sadržaj stajao na dnu, s praznim prostorom iznad, i ništa na stranici nije govorilo da pripada developeru. Kad je asistent bio gotov, zamijenio sam je git grafom i ponovo napravio svaku stranicu.
