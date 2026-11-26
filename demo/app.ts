/**
 * GitHub Pages demo. Bundled to docs/app.js by `npm run build:demo`.
 * Runs entirely in the browser: no network, no storage, no analytics.
 */
import {
  CASE_EVENTS,
  COURTS,
  RULE_TEXT,
  calculateDeadlines,
  calendarDayAdd,
  calendarMonthAdd,
  parseIsoDay,
  toIsoDay,
  toCSV,
  toICS,
  deadlineSummary,
  type CalculateResult,
  type CalculatedDeadline,
  type CaseEventKey,
  type CourtKey,
} from "../src/index.js";

/** Synthetic sample matter: fictional parties, dates placed relative to today so deadlines are upcoming. */
function sampleMatter(today: string): { caption: string; court: CourtKey; events: Partial<Record<CaseEventKey, string>> } {
  const t = parseIsoDay(today)!;
  const day = (n: number) => toIsoDay(calendarDayAdd(t, n));
  const month = (n: number) => toIsoDay(calendarMonthAdd(t, n));
  return {
    caption: "Doe v. Roe (fictional sample)",
    court: "va-circuit",
    events: {
      injury: month(-21),
      complaintFiled: day(-30),
      complaintServed: day(-9),
      interrogatoriesServed: day(-4),
      admissionRequestServed: day(-4),
      trial: month(8),
    },
  };
}

const GROUPS: Array<{ id: (typeof CASE_EVENTS)[number]["group"]; title: string }> = [
  { id: "accrual", title: "When the claim arose" },
  { id: "pleadings", title: "Pleadings and service" },
  { id: "discovery", title: "Discovery served on you" },
  { id: "trial", title: "Trial" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function $(sel: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
}

function input(id: string): HTMLInputElement {
  return document.getElementById(id) as HTMLInputElement;
}

function buildForm(): void {
  const courtSel = document.getElementById("court") as HTMLSelectElement;
  courtSel.innerHTML = COURTS.map((c) => `<option value="${c.key}">${esc(c.label)}</option>`).join("");
  input("asOf").value = todayLocal();

  const host = $("#event-fields");
  host.innerHTML = GROUPS.map((g) => {
    const fields = CASE_EVENTS.filter((e) => e.group === g.id)
      .map(
        (e) => `
        <div class="field">
          <label for="ev-${e.key}">${esc(e.label)}</label>
          <input type="date" id="ev-${e.key}" name="${e.key}" aria-describedby="help-${e.key}">
          <p class="help" id="help-${e.key}">${esc(e.help)}</p>
        </div>`,
      )
      .join("");
    return `<fieldset><legend>${esc(g.title)}</legend>${fields}</fieldset>`;
  }).join("");
}

function readInputs() {
  const events: Partial<Record<CaseEventKey, string>> = {};
  for (const e of CASE_EVENTS) {
    const v = input(`ev-${e.key}`).value;
    if (v) events[e.key] = v;
  }
  return {
    court: (document.getElementById("court") as HTMLSelectElement).value as CourtKey,
    asOf: input("asOf").value || todayLocal(),
    events,
  };
}

function stamp(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `<div class="stamp" aria-hidden="true"><span class="stamp-m">${MONTHS[Number(m) - 1]}</span><span class="stamp-d">${Number(d)}</span><span class="stamp-y">${y}</span></div>`;
}

function countdown(d: CalculatedDeadline): string {
  if (d.daysRemaining === 0) return `<span class="due today">Due today</span>`;
  if (d.isOverdue) {
    const n = -d.daysRemaining;
    return `<span class="due overdue">${n} day${n === 1 ? "" : "s"} ago</span>`;
  }
  return `<span class="due">in ${d.daysRemaining} day${d.daysRemaining === 1 ? "" : "s"}</span>`;
}

/** Escape, then keep ISO dates from breaking across lines. */
function txt(s: string): string {
  return esc(s).replace(/\d{4}-\d{2}-\d{2}/g, (m) => `<span class="nw">${m}</span>`);
}

function list(items: string[]): string {
  return `<ul>${items.map((i) => `<li>${txt(i)}</li>`).join("")}</ul>`;
}

function ruleTextBlock(keys: string[]): string {
  return keys
    .map((k) => RULE_TEXT[k])
    .filter(Boolean)
    .map(
      (t) => `
      <details class="ruletext">
        <summary>Official text: ${esc(t!.id === "UPSO" ? t!.title : `Rule ${t!.number}`)}</summary>
        <div class="ruletext-body">${esc(t!.text)}</div>
        <p class="small"><a href="${esc(t!.sourceUrl)}" rel="noopener">Official PDF</a> (captured 2026-10-15)</p>
      </details>`,
    )
    .join("");
}

function deadlineItem(d: CalculatedDeadline): string {
  const badges = [
    d.verify ? `<span class="badge verify">Verify</span>` : "",
    d.provenance === "rulebook-text" ? `<span class="badge plain">From rule text</span>` : "",
    d.calendar === "US" ? `<span class="badge plain">Federal calendar</span>` : "",
  ].join("");
  return `
  <li class="deadline${d.isOverdue ? " is-overdue" : ""}">
    ${stamp(d.dueDate)}
    <div class="deadline-body">
      <div class="deadline-head">
        <h3>${esc(d.label)}</h3>
        <div class="badges">${badges}</div>
      </div>
      <p class="when"><time datetime="${d.dueDate}">${esc(d.weekday)}, ${d.dueDate}</time> ${countdown(d)}</p>
      <p class="cite">${esc(d.citation)}</p>
      <p class="how">${txt(d.howComputed)}</p>
      ${d.verify ? `<div class="verify-box"><p class="verify-title">Check before relying on this date</p>${list(d.verifyReasons)}</div>` : ""}
      <details class="more">
        <summary>Rule and notes</summary>
        <p class="rule-desc">${esc(d.description)}</p>
        ${d.notes.length ? `<p class="small-head">Notes from the rule set</p>${list(d.notes)}` : ""}
        <p class="small">Status: unverified. Source: <a href="${esc(d.sourceUrl)}" rel="noopener">${esc(d.sourceUrl.replace(/^https:\/\//, ""))}</a></p>
        ${ruleTextBlock(d.ruleText)}
      </details>
    </div>
  </li>`;
}

let last: CalculateResult | null = null;

function render(): void {
  const { court, asOf, events } = readInputs();
  let result: CalculateResult;
  try {
    result = calculateDeadlines({ court, asOf, events });
  } catch (err) {
    $("#summary").textContent = err instanceof Error ? err.message : String(err);
    return;
  }
  last = result;

  const s = deadlineSummary(result.deadlines.map((d) => ({ dueDate: d.dueDate, completed: false })), result.asOf);
  const n = result.deadlines.length;
  const flagged = result.deadlines.filter((d) => d.verify).length;
  $("#summary").innerHTML =
    n === 0
      ? `No deadlines yet. Enter a case date on the left, or load the sample matter.`
      : `<strong>${n} deadline${n === 1 ? "" : "s"}</strong>, ${s.upcomingDeadlineCount} in the next 30 days. ${flagged} need${flagged === 1 ? "s" : ""} a closer check.`;

  (document.getElementById("dl-ics") as HTMLButtonElement).disabled = n === 0;
  (document.getElementById("dl-csv") as HTMLButtonElement).disabled = n === 0 && result.manual.length === 0;

  $("#court-notes").innerHTML = result.court.notes.map((t) => `<p>${esc(t)}</p>`).join("");
  $("#problems").innerHTML = result.problems.length
    ? `<div class="problem" role="alert">${list(result.problems.map((p) => p.message))}</div>`
    : "";

  $("#deadlines").innerHTML = result.deadlines.map(deadlineItem).join("");

  $("#manual").innerHTML = result.manual.length
    ? `<h2>Needs a date worked out by hand</h2>
       <ul class="manual-list">${result.manual
         .map(
           (m) => `<li><h3>${esc(m.label)} <span class="badge manual">Manual entry</span></h3>
             <p class="cite">${esc(m.citation)}</p><p>${esc(m.instructions)}</p>
             ${m.notes.length ? list(m.notes) : ""}</li>`,
         )
         .join("")}</ul>`
    : "";

  const needs = new Map<string, string[]>();
  for (const m of result.missing) {
    const arr = needs.get(m.needsLabel) ?? [];
    arr.push(m.label);
    needs.set(m.needsLabel, arr);
  }
  $("#missing").innerHTML = needs.size
    ? `<h2>Add a date to compute more</h2><ul class="missing-list">${[...needs]
        .map(([field, labels]) => `<li><strong>${esc(field)}</strong>: ${esc(labels.join("; "))}</li>`)
        .join("")}</ul>`
    : "";
}

function download(name: string, mime: string, body: string): void {
  const url = URL.createObjectURL(new Blob([body], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadSample(): void {
  const sample = sampleMatter(input("asOf").value || todayLocal());
  (document.getElementById("court") as HTMLSelectElement).value = sample.court;
  for (const e of CASE_EVENTS) input(`ev-${e.key}`).value = sample.events[e.key] ?? "";
  $("#caption").textContent = sample.caption;
  render();
}

function clearAll(): void {
  for (const e of CASE_EVENTS) input(`ev-${e.key}`).value = "";
  $("#caption").textContent = "";
  render();
}

function init(): void {
  buildForm();
  $("#case-form").addEventListener("input", render);
  $("#case-form").addEventListener("change", render);
  $("#case-form").addEventListener("submit", (e) => e.preventDefault());
  $("#load-sample").addEventListener("click", loadSample);
  $("#clear").addEventListener("click", clearAll);
  $("#dl-ics").addEventListener("click", () => {
    if (last) download(`virginia-deadlines-${last.asOf}.ics`, "text/calendar;charset=utf-8", toICS(last));
  });
  $("#dl-csv").addEventListener("click", () => {
    if (last) download(`virginia-deadlines-${last.asOf}.csv`, "text/csv;charset=utf-8", "﻿" + toCSV(last));
  });
  render();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
