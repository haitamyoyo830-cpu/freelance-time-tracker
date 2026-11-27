// Freelance Time Tracker rules: durations, date ranges, grouping, validation, and CSV.
// No page code here, so the same file runs in the browser and in Node tests.
// Times are stored as milliseconds since 1970 (UTC) and shown in local time.
const TimeCore = (() => {
  "use strict";

  const MINUTE = 60000;
  const HOUR = 60 * MINUTE;
  const MAX_ENTRY = 24 * HOUR;

  const pad = (n) => String(n).padStart(2, "0");
  const dateISO = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const timeHM = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  // "2026-03-02" + "09:30" in local time -> ms, or NaN
  function localMs(date, time) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !/^\d{2}:\d{2}$/.test(time || "")) return NaN;
    const [y, m, d] = date.split("-").map(Number);
    const [h, min] = time.split(":").map(Number);
    const result = new Date(y, m - 1, d, h, min);
    return result.getFullYear() === y && result.getMonth() === m - 1 && result.getDate() === d && h < 24 && min < 60 ? result.getTime() : NaN;
  }

  const durationMs = (entry, now) => Math.max(0, (entry.end ?? now) - entry.start);

  // 3725000 -> "1:02" (hours:minutes, rounded down to the minute)
  function formatHM(ms) {
    const minutes = Math.floor(ms / MINUTE);
    return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`;
  }
  // 3725000 -> "01:02:05"
  function formatClock(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  }
  // 5400000 -> 1.5 (hours, two decimals)
  const decimalHours = (ms) => Math.round((ms / HOUR) * 100) / 100;

  // Start of the range in local time: "today", "week" (from Monday), "month", or "all".
  function rangeStart(range, now) {
    const d = new Date(now);
    const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (range === "today") return midnight.getTime();
    if (range === "week") {
      const sinceMonday = (midnight.getDay() + 6) % 7;
      return new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate() - sinceMonday).getTime();
    }
    if (range === "month") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    return -Infinity;
  }

  const inRange = (entry, range, now) => entry.start >= rangeStart(range, now);

  // Projects sorted by most time, each with its entries newest first.
  function groupByProject(entries, now) {
    const groups = new Map();
    for (const entry of entries) {
      const key = entry.project;
      if (!groups.has(key)) groups.set(key, { project: key, totalMs: 0, entries: [] });
      const group = groups.get(key);
      group.totalMs += durationMs(entry, now);
      group.entries.push(entry);
    }
    for (const group of groups.values()) group.entries.sort((a, b) => b.start - a.start);
    return [...groups.values()].sort((a, b) => b.totalMs - a.totalMs || a.project.localeCompare(b.project));
  }

  const totalMs = (entries, now) => entries.reduce((sum, e) => sum + durationMs(e, now), 0);

  // ---------- Validation ----------

  const newId = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);
  const clean = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

  // input: { id?, project, description, date, startTime, endTime }
  function validateManual(input) {
    const errors = {};
    const project = clean(input.project, 80);
    const description = clean(input.description, 300);
    const start = localMs(input.date, input.startTime);
    const end = localMs(input.date, input.endTime);
    if (!project) errors.project = "Enter a project name.";
    if (Number.isNaN(start)) errors.startTime = "Enter a date and a start time.";
    if (Number.isNaN(end)) errors.endTime = "Enter an end time.";
    else if (!Number.isNaN(start) && end <= start) errors.endTime = "The end time must be after the start time. Split work past midnight into two entries.";
    else if (!Number.isNaN(start) && end - start > MAX_ENTRY) errors.endTime = "An entry can be at most 24 hours.";
    return { errors, entry: { id: input.id || newId(), project, description, start, end } };
  }

  function startTimer(project, description, now) {
    const name = clean(project, 80);
    if (!name) return { errors: { project: "Enter a project name to start the timer." } };
    return { errors: {}, entry: { id: newId(), project: name, description: clean(description, 300), start: now, end: null } };
  }

  // ---------- Storage format ----------

  const serialize = (state) => JSON.stringify({ version: 1, entries: state.entries });

  function parseStored(text) {
    const data = JSON.parse(text);
    if (!data || data.version !== 1 || !Array.isArray(data.entries)) throw new Error("Unrecognized data");
    let running = 0;
    const entries = data.entries.map((e) => {
      const ok = e && typeof e.id === "string" && typeof e.project === "string" && Number.isFinite(e.start)
        && (e.end === null || (Number.isFinite(e.end) && e.end >= e.start));
      if (!ok) throw new Error("Unrecognized entry");
      if (e.end === null) running += 1;
      return { id: e.id, project: e.project, description: typeof e.description === "string" ? e.description : "", start: e.start, end: e.end };
    });
    if (running > 1) throw new Error("More than one running timer");
    return { entries };
  }

  // ---------- CSV ----------

  const protect = (value) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);
  const csvCell = (value) => {
    const text = protect(String(value));
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  // Finished entries only, oldest first.
  function toCsv(entries) {
    const header = ["project", "description", "date", "start", "end", "hours", "duration"];
    const rows = entries.filter((e) => e.end !== null).sort((a, b) => a.start - b.start).map((e) => [
      e.project, e.description, dateISO(e.start), timeHM(e.start), timeHM(e.end), decimalHours(e.end - e.start).toFixed(2), formatHM(e.end - e.start)
    ]);
    return "﻿" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  return {
    MINUTE, HOUR, dateISO, timeHM, localMs, durationMs, formatHM, formatClock, decimalHours,
    rangeStart, inRange, groupByProject, totalMs, validateManual, startTimer, serialize, parseStored, toCsv
  };
})();

if (typeof module !== "undefined") module.exports = TimeCore;
