---
title: RoomSplit
summary: Zajednički troškovi za cimere. Računa ko kome duguje i predlaže najmanje uplata do kvita.
lead: RoomSplit vodi zajedničke troškove cimera i prijatelja na jednom mjestu, od hrane i režija do putovanja. Tačno računa balanse, do feninga, i predlaže najmanji broj uplata kojim se svi poravnaju.
role: Radio sam sam, od backenda do deploya
started: 2026-10-31
finished: 2026-11-14
commits: 51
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

<!-- TODO(emin): "Šta bih danas uradio drugačije", tvojim riječima. -->
