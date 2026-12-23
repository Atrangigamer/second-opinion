import assert from "node:assert/strict";
import { test } from "node:test";
import { audit } from "../src/audit.js";
import { duration, groupFindings, morningPage, readShift } from "../src/morning.js";

const at = (time, rest) => `2026-01-01T${time}:00.000Z ${rest}`;
const start = [at("20:00", "BEGIN      end 2026-01-02T02:15:00.000Z"), at("20:00", "ROUND      x-r0"), at("20:01", "SAVED      reports 1, next eligible z")];
const read = (...more) => readShift([...start, ...more].join("\n"));
const rounds = [0, 1].map(seed => ({ ...audit(seed), round: seed + 1 }));

test("an unfinished shift says so, and counts only the time the log proves", () => {
  const shift = read(at("20:06", "ROUND      x-r1"));
  assert.equal(shift.finished, false);
  assert.equal(shift.longest, 6 * 60000);
  const page = morningPage("x", shift, rounds.slice(0, 1));
  assert.match(page, /Not finished when this page was written\. Last entry 20:06/);
  assert.doesNotMatch(page, /Finished at/);
});

test("a resumed shift shows the stop and never joins the two parts", () => {
  const shift = read(at("20:30", "RESUME     end z"), at("22:31", "SAVED      reports 2, next"), at("22:31", "END        reports 2"));
  assert.deepEqual([shift.finished, shift.stops.length, duration(shift.longest)], [true, 1, "2 h 1 min"]);
  const page = morningPage("x", shift, rounds);
  assert.match(page, /Stopped after 20:01 and resumed at 20:30/);
  assert.match(page, /class=stop><b>Resumed/);
  assert.match(page, /Finished at 22:31/);
});

test("repeats are one finding, with the round that saw it first", () => {
  const groups = groupFindings(rounds);
  assert.deepEqual(groups.map(({ first, count }) => [first, count]), [[1, 2], [1, 2]]);
  assert.match(morningPage("x", read(), rounds), /2 disagreements for a person to check/);
});

test("damaged lines are counted, and a log without a start is refused", () => {
  assert.match(morningPage("x", read("garbage", "2026-99-99T00:00:00Z SAVED"), []), /2 log lines could not be read/);
  assert.throws(() => readShift("garbage"), /BEGIN/);
});

test("text from files is escaped", () => {
  const page = morningPage("<script>", read(), [{ ...rounds[0], pinned: { rows: [], findings: [] }, weight: undefined }]);
  assert.ok(page.includes("&lt;script&gt;") && !page.includes("<script>"));
  const quantity = "<img src=x>";
  const evil = { ...rounds[0], pinned: { ...rounds[0].pinned, findings: [{ ...rounds[0].pinned.findings[0], quantity }] } };
  assert.doesNotMatch(morningPage("x", read(), [evil]), /<img/);
});

test("no findings, missing rounds and a failed self-check are all stated", () => {
  const quiet = { ...rounds[0], pinned: { rows: [], findings: [] }, weight: undefined };
  assert.match(morningPage("x", read(), [quiet]), /No disagreements found so far[\s\S]*1 round came from a version without/);
  assert.match(morningPage("x", read(), []), /No round data to read[\s\S]*missing for 1 report/);
  const bad = { ...quiet, clean: { disagreements: [1], violations: [] } };
  assert.match(morningPage("x", read(), [bad]), /The self-check failed[\s\S]*Self-check failed 1 time\. Do not trust/);
});
