const test = require("node:test");
const assert = require("node:assert");
const T = require("../core.js");

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

test("formats durations", () => {
  assert.strictEqual(T.formatHM(3725000), "1:02");
  assert.strictEqual(T.formatClock(3725000), "01:02:05");
  assert.strictEqual(T.decimalHours(5400000), 1.5);
});

test("validates manual entries", () => {
  const ok = T.validateManual({ project: " Demo  site ", date: "2026-03-02", startTime: "09:30", endTime: "11:00" });
  assert.deepStrictEqual(ok.errors, {});
  assert.strictEqual(ok.entry.project, "Demo site");
  assert.strictEqual(ok.entry.end - ok.entry.start, 90 * 60000);
  const bad = T.validateManual({ project: "", date: "2026-03-02", startTime: "11:00", endTime: "10:00" });
  assert.deepStrictEqual(Object.keys(bad.errors).sort(), ["endTime", "project"]);
});

test("starts a timer only with a project", () => {
  assert.ok(T.startTimer("  ", "", 0).errors.project);
  const { entry } = T.startTimer("Demo", "Design", 1000);
  assert.strictEqual(entry.end, null);
});

test("groups entries by project with totals, running timer included", () => {
  const now = at(2026, 3, 4, 12);
  const entries = [
    { id: "1", project: "A", description: "", start: at(2026, 3, 4, 9), end: at(2026, 3, 4, 10) },
    { id: "2", project: "B", description: "", start: at(2026, 3, 3, 9), end: at(2026, 3, 3, 9, 30) },
    { id: "3", project: "A", description: "", start: at(2026, 3, 4, 11), end: null }
  ];
  const groups = T.groupByProject(entries, now);
  assert.deepStrictEqual(groups.map((g) => [g.project, g.totalMs / 60000]), [["A", 120], ["B", 30]]);
  assert.strictEqual(groups[0].entries[0].id, "3");
});

test("week starts on Monday", () => {
  const wednesday = at(2026, 3, 4, 15);
  assert.strictEqual(T.rangeStart("week", wednesday), at(2026, 3, 2));
  assert.strictEqual(T.rangeStart("month", wednesday), at(2026, 3, 1));
});

test("exports finished entries to CSV", () => {
  const csv = T.toCsv([
    { id: "1", project: "Demo, Inc", description: "=cmd", start: at(2026, 3, 2, 9), end: at(2026, 3, 2, 10, 45) },
    { id: "2", project: "Running", description: "", start: at(2026, 3, 2, 11), end: null }
  ]);
  const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
  assert.deepStrictEqual(lines, ["project,description,date,start,end,hours,duration", '"Demo, Inc",\'=cmd,2026-03-02,09:00,10:45,1.75,1:45']);
});

test("rejects saved data with two running timers", () => {
  const two = JSON.stringify({ version: 1, entries: [{ id: "a", project: "x", start: 1, end: null }, { id: "b", project: "y", start: 2, end: null }] });
  assert.throws(() => T.parseStored(two));
});
