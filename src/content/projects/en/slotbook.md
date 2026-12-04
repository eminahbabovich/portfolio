---
title: SlotBook
summary: Booking for reading rooms, gyms and office hours. The database itself rejects overlapping slots, even when two people click at the same moment.
lead: SlotBook books desks in reading rooms, gym sessions, meeting rooms and office hours. It replaces the group chat or spreadsheet where bookings overlap and nobody knows who took what. Every organisation has its own resources, staff, members and time zone.
role: Sole developer, backend to deployment
started: 2026-11-10
finished: 2026-11-28
commitCount: 235
branch: slotbook
# Milestones checked against the SlotBook repo on GitHub: hash, diffstat and date as they are there.
commits:
  - {
      type: feat,
      message: "Database rejects overlapping bookings",
      section: stack-and-why,
      hash: 2b6d9e3aa9bef7f24ee32ec8c5336030e67cfab5,
      added: 146,
      removed: 0,
      date: 2026-11-14T07:51:15Z,
    }
  - {
      type: test,
      message: "Twenty concurrent bookings, one winner",
      section: twenty-clicks-at-once-one-slot,
      hash: b29346f60531907c82165e33b4cb7a3b130c5f15,
      added: 156,
      removed: 1,
      date: 2026-11-14T09:08:15Z,
    }
  - {
      type: feat,
      message: "Frontend live on Vercel",
      section: stack-and-why,
      hash: 87afe22c61857a111ff02504e10807948f075c6a,
      added: 22,
      removed: 12,
      date: 2026-11-25T18:13:13Z,
    }
stack: [Spring Boot, PostgreSQL, React, Testcontainers]
live: https://slot-book-delta.vercel.app
repo: https://github.com/eminahbabovich/SlotBook
cover: ../../../assets/projects/slotbook-calendar.png
coverAlt: SlotBook week calendar for a reading room desk, with free and taken hourly slots and a booking ticket
architecture:
  - { part: React 19 + Vite, runsOn: Vercel }
  - { part: Spring Boot 4.1 API, runsOn: Render }
  - { part: PostgreSQL 17, runsOn: Neon }
order: 1
---

## Stack and why

The backend is Java 21 with Spring Boot 4.1 and PostgreSQL 17, with Flyway for migrations. I picked PostgreSQL because it can reject overlapping bookings by itself, with an `EXCLUDE USING gist` constraint. A check in Java would not be enough: two requests that arrive at the same moment both see a free slot.

Tests use JUnit and Testcontainers, so they run against a real PostgreSQL in Docker, not H2. That matters here, because the bugs I cared about only show up on the real database. The backend has 595 tests, the frontend 337 Vitest tests and 9 Playwright tests that go through the real backend and database. CI runs the tests and gitleaks over the whole git history on every push.

The frontend is React 19 with Vite. Vercel forwards `/api` to the backend on Render, so the browser sees a single address.

## The hardest problems

### Twenty clicks at once, one slot

`BookingIstovremenoApiTest` sends 20 requests for the same slot through a real HTTP server, in four rounds. In each round exactly one gets through and the other 19 get `409`. The first version deadlocked (`40P01`): PostgreSQL writes the row first and then looks for conflicts, so two transactions waited on each other. Booking now locks the resource first. Without the lock the test sometimes passed twice in a row, which is why it runs four rounds.

<!-- race -->

### Daylight saving time does not move slots

Opening hours are local, in the organisation's zone (`Europe/Sarajevo`), and slots are stored as `TIMESTAMPTZ`. A rule like "Mondays from 08:00" gives an 08:00 slot by the wall clock in both winter (+01:00) and summer (+02:00). On the night the clocks go back, a rule from 00 to 04 has five hourly slots, not four. When I tried taking the zone offset at query time instead of the slot's date, all four DST tests failed.

### A webhook that refunded four times

Stripe can deliver the same event more than once, even at the same moment. `StripeWebhookApiTest` sends five identical deliveries at once. In the first version a correctly paid slot was refunded four times. Now exactly one delivery is processed and the others change nothing.

![SlotBook door screen: today's slots for each resource and a QR code for booking from a phone](../../../assets/projects/slotbook-door-screen.png)

An admin can put a tablet by the door that shows today's slots. People who are not members yet scan the code and book from their phone.

## What I would do differently today

I would test every kind of notification, not just the one I started with. `PushApiTest` only checked push for a waitlist offer. Once push notifications were in, a reminder created one row for email and one for each browser, but an older index allowed only one reminder row per booking. `sendReminders` runs as one transaction, so a single user with notifications turned on could break reminders for everyone in that batch. That code was in production. I only found the bug when a test for the reminder text failed on that index, and I don't know whether a batch actually failed there.

I would also give every end-to-end test its own data. A Playwright test once failed after 90 seconds because I picked a slot that another test had already taken in the same organisation. The code was fine. The test wasn't.
