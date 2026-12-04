import recorded from "./race-run.json";
import { parseRaceRun } from "../lib/race";

/**
 * One round of SlotBook's BookingIstovremenoApiTest, recorded with -Drace.out on Emin's
 * machine. Replace the JSON with a new run; never edit the numbers by hand.
 */
export const raceRun = parseRaceRun(recorded);

/** The project whose branch and case study show the demo. */
export const raceProject = "slotbook";

/**
 * The constraint that makes a double booking impossible, copied verbatim from the
 * SlotBook repo. The link pins the commit, so the lines it points to never move.
 */
export const raceSnippet = {
  path: "backend/src/main/resources/db/migration/V37__capacity_seats.sql",
  url: "https://github.com/eminahbabovich/SlotBook/blob/dc87a8944ef95cf00895397475d7e2d5f69c1402/backend/src/main/resources/db/migration/V37__capacity_seats.sql#L14-L18",
  firstLine: 14,
  code: `ALTER TABLE bookings ADD CONSTRAINT bookings_mjesto_bez_preklapanja EXCLUDE USING gist (
    resource_id WITH =,
    seat WITH =,
    tstzrange(start_time, end_time) WITH &&
) WHERE (status IN ('PENDING', 'CONFIRMED'));`,
} as const;

/** Protocol and database names in the drawing: identifiers, the same in every language. */
export const raceLabels = {
  node: "PostgreSQL",
  created: "201 Created",
  conflict: "409 Conflict",
  play: "▶︎",
} as const;
