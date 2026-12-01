---
title: RoomSplit
summary: Shared expenses for roommates. It works out who owes whom and suggests the fewest payments to settle up.
lead: RoomSplit keeps shared expenses for roommates and friends in one place, from food and bills to trips. It works out exact balances, down to the last cent, and suggests the smallest number of payments that settles everyone up.
role: Sole developer, backend to deployment
started: 2026-10-31
finished: 2026-11-14
commitCount: 51
branch: roomsplit
# Milestones checked against the roomsplit repo on GitHub: hash, diffstat and date as they are there.
commits:
  - {
      type: feat,
      message: "Exact splits in cents, no cent lost",
      section: splitting-money-without-losing-a-cent,
      hash: 77b86931d75ba6ec0b959a8517e1c352903cd4d8,
      added: 263,
      removed: 0,
      date: 2026-11-01T12:33:18Z,
    }
  - {
      type: feat,
      message: "Fewest payments to settle every balance",
      section: the-fewest-payments-exactly,
      hash: cdaf156e645e1f5226ff9f6c37f5256acd267b1c,
      added: 481,
      removed: 0,
      date: 2026-11-01T12:53:42Z,
    }
  - {
      type: chore,
      message: "Dockerfile and health check for the deploy",
      section: stack-and-why,
      hash: 721fd25271e22351c447fe0bf683b7eddb227608,
      added: 66,
      removed: 10,
      date: 2026-11-08T11:16:05Z,
    }
stack: [Spring Boot, PostgreSQL, React, Docker]
live: https://roomsplit-seven.vercel.app
repo: https://github.com/eminahbabovich/roomsplit
cover: ../../../assets/projects/roomsplit-balances.png
coverAlt: RoomSplit balances screen showing who owes whom and a single suggested payment
architecture:
  - { part: React 19 + Vite, runsOn: Vercel }
  - { part: Spring Boot 4.1 in Docker, runsOn: Render }
  - { part: PostgreSQL 17, runsOn: Neon }
order: 2
---

The live demo runs on free plans, so the backend and database go to sleep when nobody is using them. The first request after a pause can take up to a minute.

## Stack and why

The backend is Java 21 with Spring Boot 4.1, Spring Security with JWT and PostgreSQL 17. It follows three layers, `Controller → Service → Repository`: controllers hold no business logic, and the API never returns JPA entities, only DTOs as Java records. Only Flyway changes the schema; Hibernate just validates it (`ddl-auto=validate`).

Money is `NUMERIC` in the database and `BigDecimal` in Java, never `double`, because `double` cannot even represent 0.1 exactly.

The frontend is React 19 with Vite and plain CSS, with my own design and no UI library. The backend ships as a multi-stage Docker image that runs as a regular user, not root.

## The hardest problems

### Splitting money without losing a cent

The split is calculated in cents as whole numbers. The remainder goes to the first people in the list, one cent each, so 100.00 split three ways is 33.34 + 33.33 + 33.33 and the parts always add up to the total. An amount with more than two decimals is rejected with an error instead of being rounded quietly, because then someone would pay a different amount than they entered.

### The fewest payments, exactly

A greedy algorithm usually finds the smallest set of payments, but not always: there are cases where it needs four payments and three are enough, and a test covers one. So `SettlementPlanner` uses dynamic programming over subsets. A test compares it with an independent algorithm on 400 random cases. The cost is exponential time, so it is exact up to 20 members with a non-zero balance and falls back to greedy above that, which is plenty for a flat or a group of friends.

### Paging expenses without loading everything

Each expense has its shares. Fetching that list in the same query as a page would make Hibernate load every row and page in memory. The page query fetches only the one-to-one links (who paid, who entered it), and the shares for all expenses on the page come in one extra `in :ids` query.

![RoomSplit new expense dialog: who paid, category, an equal split and each person's share in KM](../../../assets/projects/roomsplit-new-expense.png)

When you add an expense, the split updates live as you change who takes part.

## What I would do differently today

I would use Testcontainers from day one. The database tests ran against my local PostgreSQL and read variables from `.env`. Once I ran the command from the wrong folder and the tests started without them. In SlotBook the tests start their own database in Docker and don't depend on my machine.

I would build login the way I did in SlotBook. RoomSplit has only a JWT that lasts 60 minutes, with no refresh token and no server-side logout. At first I kept the token in `localStorage`, so logging in in one tab overwrote the token in the others. I only saw it when I tried three users in the same browser. I moved it to `sessionStorage`, but now every new tab asks you to log in again. I also left rate limiting on login and on join codes for later. Today it would go in from the start.

I would rotate the leftover cent. Right now it always goes to the first people in the list, so over many expenses the same people pay a cent or two more.
