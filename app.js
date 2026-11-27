// Page behavior: the timer, manual entries, the project list, and export.
// The rules (durations, ranges, CSV) live in core.js.
(() => {
  "use strict";

  const STORAGE_KEY = "freelance-time-tracker.v1";
  const T = TimeCore;
  const $ = (id) => document.getElementById(id);

  let state = { entries: [] };
  let range = "week";
  let editingId = null;
  let undo = null;
  let storageOk = true;
  let tick = null;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const running = () => state.entries.find((e) => e.end === null) || null;
  const dayLabel = (ms) => new Date(ms).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  // ---------- Storage ----------

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) state = T.parseStored(raw);
    } catch {
      storageOk = false;
      $("storage-alert").textContent = "Your saved time could not be read, or this browser blocks saving. Nothing was changed. New entries won't be kept.";
      $("storage-alert").hidden = false;
    }
  }

  function save() {
    if (!storageOk) return;
    try { localStorage.setItem(STORAGE_KEY, T.serialize(state)); } catch {
      $("storage-alert").textContent = "Not saved: this browser's storage is full or turned off. Export a CSV to keep a copy.";
      $("storage-alert").hidden = false;
    }
  }

  function commit(next, message, undoState) {
    state = next;
    save();
    undo = undoState || null;
    $("message").hidden = !message;
    $("message-text").textContent = message || "";
    $("undo-button").hidden = !undoState;
    render();
  }

  // ---------- Rendering ----------

  function renderTimer() {
    const current = running();
    const form = $("timer-form");
    $("timer-button").textContent = current ? "Stop timer" : "Start timer";
    $("timer-button").classList.toggle("is-stop", Boolean(current));
    form.classList.toggle("is-running", Boolean(current));
    if (current && document.activeElement !== form.project && document.activeElement !== form.description) {
      form.project.value = current.project;
      form.description.value = current.description;
    }
    $("timer-status").textContent = current
      ? `Running since ${T.timeHM(current.start)} on ${current.project}. It keeps running if you close the tab.`
      : "The timer keeps running if you close the tab.";
    updateClock();
    clearInterval(tick);
    if (current) tick = setInterval(updateClock, 1000);
  }

  function updateClock() {
    const current = running();
    $("clock").textContent = T.formatClock(current ? Date.now() - current.start : 0);
    document.title = current ? `${T.formatClock(Date.now() - current.start)} · Freelance Time Tracker` : "Freelance Time Tracker";
  }

  function render() {
    const now = Date.now();
    const sum = (r) => T.formatHM(T.totalMs(state.entries.filter((e) => T.inRange(e, r, now)), now));
    $("stat-today").textContent = sum("today");
    $("stat-week").textContent = sum("week");
    $("stat-month").textContent = sum("month");

    $("project-list").innerHTML = [...new Set(state.entries.map((e) => e.project))].sort().map((p) => `<option value="${esc(p)}"></option>`).join("");

    for (const chip of $("ranges").querySelectorAll(".chip")) chip.setAttribute("aria-pressed", String(chip.dataset.range === range));

    const shown = state.entries.filter((e) => T.inRange(e, range, now));
    const groups = T.groupByProject(shown, now);
    $("groups").innerHTML = groups.map((g) => `
      <section class="project" aria-label="${esc(g.project)}">
        <header class="project-head">
          <h3>${esc(g.project)}</h3>
          <p class="project-total"><strong>${T.formatHM(g.totalMs)}</strong> <span class="hint">${T.decimalHours(g.totalMs).toFixed(2)} h · ${g.entries.length} ${g.entries.length === 1 ? "entry" : "entries"}</span></p>
        </header>
        <ul class="entries">
          ${g.entries.map((e) => `
            <li class="${e.end === null ? "is-running" : ""}">
              <span class="entry-when">${dayLabel(e.start)} · ${T.timeHM(e.start)}–${e.end === null ? "now" : T.timeHM(e.end)}</span>
              <span class="entry-what">${esc(e.description) || '<span class="hint">No description</span>'}</span>
              <span class="entry-time">${e.end === null ? '<span class="badge badge--good">Running</span>' : T.formatHM(e.end - e.start)}</span>
              <span class="entry-actions">
                ${e.end === null ? "" : `<button type="button" class="button button--small" data-action="edit" data-id="${esc(e.id)}">Edit<span class="visually-hidden"> entry from ${T.timeHM(e.start)}</span></button>`}
                <button type="button" class="button button--small button--danger" data-action="delete" data-id="${esc(e.id)}">Delete<span class="visually-hidden"> entry from ${T.timeHM(e.start)}</span></button>
              </span>
            </li>`).join("")}
        </ul>
      </section>`).join("");

    $("empty").hidden = groups.length > 0;
    $("empty").textContent = state.entries.length
      ? `No time tracked ${range === "week" ? "this week" : "this month"}. Try All time.`
      : "No time tracked yet. Start the timer, add time manually, or Load demo.";
    renderTimer();
  }

  // ---------- Timer ----------

  function showErrors(form, errors) {
    for (const el of form.querySelectorAll("[data-error]")) {
      el.textContent = errors[el.dataset.error] || "";
      const input = form.elements[el.dataset.error];
      if (input) input.setAttribute("aria-invalid", String(Boolean(errors[el.dataset.error])));
    }
    const first = Object.keys(errors)[0];
    if (first && form.elements[first]) form.elements[first].focus();
  }

  $("timer-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const current = running();
    const now = Date.now();
    if (current) {
      const project = form.project.value.trim() || current.project;
      const stopped = { ...current, project, description: form.description.value.trim(), end: Math.max(now, current.start) };
      form.description.value = "";
      commit({ entries: state.entries.map((e) => (e.id === current.id ? stopped : e)) },
        `Stopped: ${T.formatHM(stopped.end - stopped.start)} on ${stopped.project}.`);
      return;
    }
    const { errors, entry } = T.startTimer(form.project.value, form.description.value, now);
    showErrors(form, errors);
    if (entry) commit({ entries: [...state.entries, entry] }, `Timer started for ${entry.project}.`);
  });

  // Typing in the timer fields while it runs updates the running entry.
  for (const name of ["project", "description"]) {
    $("timer-form").elements[name].addEventListener("change", () => {
      const current = running();
      const value = $("timer-form").elements[name].value.trim();
      if (!current || (name === "project" && !value)) return;
      state = { entries: state.entries.map((e) => (e.id === current.id ? { ...e, [name]: value } : e)) };
      save();
      render();
    });
  }

  // ---------- Manual entries and editing ----------

  function readTimeForm(form, id) {
    return T.validateManual({ id, project: form.project.value, description: form.description.value, date: form.date.value, startTime: form.startTime.value, endTime: form.endTime.value });
  }

  $("manual-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const { errors, entry } = readTimeForm(form);
    if (Object.keys(errors).length) return showErrors(form, errors);
    showErrors(form, {});
    form.description.value = "";
    form.startTime.value = form.endTime.value;
    form.endTime.value = "";
    commit({ entries: [...state.entries, entry] }, `Added ${T.formatHM(entry.end - entry.start)} on ${entry.project}.`);
  });

  function openEdit(id) {
    const entry = state.entries.find((e) => e.id === id);
    editingId = id;
    const form = $("edit-form");
    form.project.value = entry.project;
    form.description.value = entry.description;
    form.date.value = T.dateISO(entry.start);
    form.startTime.value = T.timeHM(entry.start);
    form.endTime.value = T.timeHM(entry.end);
    showErrors(form, {});
    $("edit-dialog").showModal();
  }

  $("edit-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const { errors, entry } = readTimeForm(form, editingId);
    if (Object.keys(errors).length) return showErrors(form, errors);
    $("edit-dialog").close();
    commit({ entries: state.entries.map((e) => (e.id === editingId ? entry : e)) }, "Entry saved.");
  });

  $("groups").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    if (button.dataset.action === "edit") openEdit(button.dataset.id);
    if (button.dataset.action === "delete") {
      const before = state;
      commit({ entries: state.entries.filter((e) => e.id !== button.dataset.id) }, "Entry deleted.", before);
    }
  });

  $("ranges").addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    range = chip.dataset.range;
    render();
  });

  $("undo-button").addEventListener("click", () => { if (undo) commit(undo, "Undone."); });

  $("demo-button").addEventListener("click", () => {
    const before = state;
    commit({ entries: window.makeDemoEntries(Date.now()) }, "Loaded demo time for three fictional projects. Click Undo to go back to your own.", before);
  });

  $("export-button").addEventListener("click", () => {
    const now = Date.now();
    const entries = state.entries.filter((e) => T.inRange(e, range, now) && e.end !== null);
    if (!entries.length) {
      $("message").hidden = false;
      $("message-text").textContent = "No finished entries in this view to export.";
      $("undo-button").hidden = true;
      return;
    }
    const label = { week: "this-week", month: "this-month", all: "all" }[range];
    const blob = new Blob([T.toCsv(entries)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `time-${label}-${T.dateISO(now)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("message").hidden = false;
    $("message-text").textContent = `Exported ${entries.length} ${entries.length === 1 ? "entry" : "entries"} (${T.formatHM(T.totalMs(entries, now))}).`;
    $("undo-button").hidden = true;
  });

  for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", () => button.closest("dialog").close());

  window.addEventListener("storage", (event) => { if (event.key === STORAGE_KEY) { load(); render(); } });

  // Defaults for the manual form: today, and the last project used.
  const manual = $("manual-form");
  manual.date.value = T.dateISO(Date.now());

  load();
  const last = [...state.entries].sort((a, b) => b.start - a.start)[0];
  if (last) manual.project.value = last.project;
  render();
})();
