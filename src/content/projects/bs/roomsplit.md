---
title: RoomSplit
summary: Zajednički troškovi za cimere. Računa ko kome duguje i predlaže najmanje uplata do kvita.
lead: RoomSplit vodi zajedničke troškove cimera i prijatelja na jednom mjestu, od hrane i režija do putovanja. Tačno računa balanse, do feninga, i predlaže najmanji broj uplata kojim se svi poravnaju.
role: Radio sam sam, od backenda do deploya
started: 2026-10-31
finished: 2026-11-14
commitCount: 51
branch: roomsplit
# Milestones checked against the roomsplit repo on GitHub: hash, diffstat and date as they are there.
commits:
  - {
      type: feat,
      message: "Tačna podjela u feninzima, nijedan fening ne fali",
      section: podjela-novca-bez-izgubljenog-feninga,
      hash: 77b86931d75ba6ec0b959a8517e1c352903cd4d8,
      added: 263,
      removed: 0,
      date: 2026-11-01T12:33:18Z,
    }
  - {
      type: feat,
      message: "Najmanje uplata da se izravnaju svi balansi",
      section: najmanje-uplata-tačno,
      hash: cdaf156e645e1f5226ff9f6c37f5256acd267b1c,
      added: 481,
      removed: 0,
      date: 2026-11-01T12:53:42Z,
    }
  - {
      type: chore,
      message: "Dockerfile i health check za deploy",
      section: tehnologije-i-zašto-baš-one,
      hash: 721fd25271e22351c447fe0bf683b7eddb227608,
      added: 66,
      removed: 10,
      date: 2026-11-08T11:16:05Z,
    }
stack: [Spring Boot, PostgreSQL, React, Docker]
live: https://roomsplit-seven.vercel.app
repo: https://github.com/eminahbabovich/roomsplit
cover: ../../../assets/projects/roomsplit-balances.png
coverAlt: RoomSplit ekran balansa, ko kome duguje i jedna predložena uplata
architecture:
  - { part: React 19 + Vite, runsOn: Vercel }
  - { part: Spring Boot 4.1 u Dockeru, runsOn: Render }
  - { part: PostgreSQL 17, runsOn: Neon }
order: 2
---

Demo radi na besplatnim planovima, pa se backend i baza uspavaju kad ih niko ne koristi. Prvi zahtjev poslije pauze može trajati i do minutu.

## Tehnologije i zašto baš one

Backend je Java 21 sa Spring Bootom 4.1, Spring Securityjem (JWT) i PostgreSQL 17. Ima tri sloja, `Controller → Service → Repository`. Kontroleri nemaju poslovnu logiku, a API nikad ne vraća JPA entitete, samo DTO-ove kao Java recorde. Šemu mijenja samo Flyway, a Hibernate je samo provjerava (`ddl-auto=validate`).

Novac je u bazi `NUMERIC`, a u Javi `BigDecimal`, nikad `double`, jer `double` ne može tačno zapisati ni 0.1.

Frontend je React 19 s Viteom i običnim CSS-om, s mojim dizajnom i bez UI biblioteke. Backend ide kao multi-stage Docker slika koja se pokreće kao običan korisnik, ne kao root.

## Najteži problemi

### Podjela novca bez izgubljenog feninga

Podjela se računa u feninzima, kao cijeli brojevi. Ostatak dobijaju prvi u listi, po jedan fening, pa je 100,00 KM na troje 33,34 + 33,33 + 33,33 i zbir dijelova je uvijek tačno jednak ukupnom iznosu. Iznos s više od dvije decimale se odbija s greškom, ne zaokružuje se tiho, jer bi onda neko platio drugačije nego što je unio.

### Najmanje uplata, tačno

Greedy algoritam obično nađe najmanji broj uplata, ali ne uvijek. Postoje slučajevi gdje on da četiri uplate, a dovoljne su tri, i jedan takav je pokriven testom. Zato `SettlementPlanner` koristi dinamičko programiranje nad podskupovima. Test ga poredi s nezavisnim algoritmom na 400 nasumičnih primjera. Cijena je eksponencijalno vrijeme, pa je tačan do 20 članova s balansom različitim od nule, a preko toga prelazi na greedy. Za stan ili društvo to je više nego dovoljno.

### Stranice troškova bez učitavanja svega

Svaki trošak ima svoje dijelove. Kad bi se ta lista dohvatala u istom upitu sa stranicom, Hibernate bi učitao sve redove i paginirao u memoriji. Upit za stranicu zato uzima samo veze "prema jednom" (ko je platio, ko je unio), a dijelovi svih troškova sa stranice stižu jednim dodatnim upitom (`in :ids`).

![RoomSplit prozor za novi trošak: ko je platio, kategorija, jednaka podjela i dio svakog člana u KM](../../../assets/projects/roomsplit-new-expense.png)

Dok unosiš trošak, podjela se mijenja uživo, čim promijeniš ko učestvuje.

## Šta bih danas uradio drugačije

Testcontainers bih uključio od prvog dana. Testovi s bazom su išli na moj lokalni PostgreSQL i čitali varijable iz `.env`. Kad sam jednom pokrenuo komandu iz pogrešnog foldera, test je krenuo bez njih. U SlotBooku testovi dižu svoju bazu u Dockeru i ne zavise od mog računara.

Prijavu bih napravio kao u SlotBooku. RoomSplit ima samo JWT koji važi 60 minuta, bez refresh tokena i bez odjave na serveru. Token sam prvo čuvao u `localStorage`, pa je prijava u jednom tabu pregazila token u ostalim. To sam vidio tek kad sam probao s tri korisnika u istom browseru. Prešao sam na `sessionStorage`, ali sad svaki novi tab traži novu prijavu. Ograničenje broja pokušaja za prijavu i kod za pridruživanje sam ostavio za kasnije, a danas bi ušlo odmah.

Ostatak od feninga bih rotirao. Sad uvijek ide prvima u listi, pa kroz mnogo troškova isti ljudi plate koji fening više.
