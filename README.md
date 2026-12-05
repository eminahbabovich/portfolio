# eminahbabovic.com

Moj portfolio. Cijeli sajt je jedan `git log --graph`: početna je `HEAD` s mojim zadnjim javnim commitom, svaki projekat je grana sa stvarnim commitovima i mergeom, a dno stranice je `initial commit`.

![Početna stranica u tamnoj temi](docs/home.png)

Uživo: [eminahbabovic.com](https://eminahbabovic.com) (engleski) i [eminahbabovic.com/bs/](https://eminahbabovic.com/bs/) (bosanski).

## Šta ima

- Case study za SlotBook, RoomSplit i ovaj sajt, s prekretnicama koje vode do teksta koji ih objašnjava
- Race demo: snimak pravog SlotBook testa u kojem 20 zahtjeva traži isti termin, a prođe jedan
- Poređenje s oglasom: regruter zalijepi oglas i dobije `git diff job-ad..emin`, gdje svaki `+` mora imati dokaz sa sajta koji provjeri server
- `/log/[repo]`: cijela git historija SlotBooka, RoomSplita i ovog sajta kao graf, s pretragom, folderima i detaljima svakog commita
- AI asistent koji odgovara o mom radu (Workers AI), uz rate limit, Turnstile i dnevni limit
- Komandna paleta na `Ctrl K` i terminal na tipki lijevo od `1`
- Kontakt forma (Turnstile, honeypot, rate limit, Resend) i CV kao PDF na oba jezika
- Bilješke s RSS feedom

## Stack

Astro 7 s React 19 islandima, TypeScript strict, Tailwind CSS v4. Sajt radi kao jedan Cloudflare Worker: stranice su prerenderovane i idu kao static assets, a kod se pokreće samo za `/api/*`.

| Dio          | Čime                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| Stranice     | Astro, content collections sa Zod shemama, `src/i18n/ui.ts` za sve tekstove                             |
| Interakcija  | React samo za paletu (`cmdk`); terminal, chat i graf su obični TypeScript moduli                        |
| API          | `src/pages/api/`: `chat`, `match`, `contact`, `github`, `log`                                           |
| Podaci uživo | GitHub GraphQL i REST, keš u KV-u, stara kopija kad GitHub ne odgovara                                  |
| Zaštita      | Rate Limiting bindinzi, Turnstile, Zod validacija na svakom ulazu                                       |
| Font         | Mona Sans, izrezan na jedan fajl od ~62 KB (`scripts/subset-font.py`); JetBrains Mono samo za git i kod |

```
src/
├─ components/   home (graf, hero, grane), log, palette, terminal, chat, contact, cv, notes, ui
├─ content/      projects/en i bs, notes, ai/knowledge.md
├─ data/         činjenice o meni i projektima (profile, cv, stack, repos …)
├─ i18n/         ui.ts s oba jezika
├─ lib/          čista logika: git-graph, github, log, ai, turnstile, email, palette
├─ pages/        [...lang]/ za stranice, api/ za Worker rute
└─ styles/       tokens.css (obje teme), global.css, motion.css
```

Raspored grafa je čista funkcija (`src/lib/git-graph.ts`), pa je testiran bez browsera. Na stranici ga crta `src/components/home/git-graph.ts`.

## Kvalitet

Lighthouse za mobitel na živom sajtu, 3. decembra 2026. Za početnu je ovo medijana pet mjerenja, a za ostale stranice jedno ili dva.

| Stranica               | Performance | Accessibility | Best Practices | SEO | LCP          | CLS           |
| ---------------------- | ----------- | ------------- | -------------- | --- | ------------ | ------------- |
| `/`                    | 100         | 100           | 100            | 100 | 1,2 s        | 0             |
| `/bs/`                 | 100         | 100           | 100            | 100 | 1,3 s        | 0             |
| `/projects/roomsplit/` | 100         | 100           | 100            | 100 | 1,3 do 1,5 s | 0             |
| `/log/portfolio/`      | 98 do 100   | 100           | 100            | 100 | 1,1 do 1,2 s | 0,002 do 0,04 |

Na početnoj se u prvom učitavanju šalje oko 12 KB JavaScripta (gzip, mjereno 5. decembra 2026.), a budžet je 80 KB. Paleta, terminal i chat se učitavaju tek kad ih otvoriš.

Testovi:

- 249 unit testova (Vitest): graf, i18n, prompt asistenta, pravila poređenja s oglasom, GitHub i log API, kontakt
- 180 e2e testova (Playwright) na produkcijskom buildu u workerdu, uz provjeru kontrasta, tastature i naslova na glavnim stranicama u obje teme
- isti e2e testovi i u Firefoxu, Safariju (WebKit), na iPhoneu i Pixelu: `npm run test:browsers`
- GitHub Actions na svaki PR: lint, `astro check`, Vitest, build, Playwright

## Pokretanje

Treba Node 22.23.4 ili noviji (parna verzija) i npm.

```sh
npm install
cp .dev.vars.example .dev.vars   # Turnstile test ključ; GITHUB_TOKEN i RESEND_API_KEY po želji
npm run dev                       # http://localhost:4321, radi u workerdu
```

Bez `GITHUB_TOKEN` sajt radi, samo dijelovi s GitHub podacima pokažu stanje kad podataka nema.

| Komanda                             | Šta radi                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run build` / `npm run preview` | produkcijski build i lokalni Worker                                                                |
| `npm run check`                     | `astro check` i `tsc`                                                                              |
| `npm run lint`                      | ESLint i Prettier                                                                                  |
| `npm run test`                      | Vitest                                                                                             |
| `npm run test:e2e`                  | Playwright u Chromiumu                                                                             |
| `npm run test:browsers`             | Playwright u Firefoxu, WebKitu, na iPhoneu i Pixelu (prvo `npx playwright install firefox webkit`) |
| `npm run shots`                     | screenshotovi stranica u `shots/` (1440 i 390, obje teme)                                          |
| `npm run cv:pdf`                    | štampa `/cv/` i `/bs/cv/` u `public/cv/*.pdf`                                                      |
| `npm run og`                        | slike za dijeljenje u `public/og/`                                                                 |
| `npm run eval:chat`                 | pitanja za AI asistenta, rezultati u `evals/`                                                      |
| `npm run eval:match`                | šest testnih oglasa kroz poređenje, rezultati u `evals/`                                           |
| `npm run font`                      | ponovo reže font (treba `pip install fonttools brotli`)                                            |

Deploy ide sam: Workers Builds pokrene build na svaki push na `main`. Tajne (`GITHUB_TOKEN`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`) su samo u Cloudflare dashboardu, preko `wrangler secret put`.

Plan i odluke su u [PLAN.md](PLAN.md).
