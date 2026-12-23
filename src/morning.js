// One plain page for a whole shift. It reports what the log and round files show, and nothing more.
import { fingerprint } from "./fingerprint.js";
import { referenceLines } from "./crew.js";
import { explain } from "./explain.js";

const LINE = /^(\S+Z) +([A-Z]+)\b(.*)$/;
const MARKS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = value => String(value).replaceAll(/[&<>"']/g, mark => MARKS[mark]);
const clock = time => new Date(time).toISOString().slice(11, 16);

export function duration(ms) {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** Reads a shift log. Lines it cannot read are counted, not hidden. */
export function readShift(text) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  const events = lines.map(line => LINE.exec(line)).filter(match => match && Number.isFinite(Date.parse(match[1])))
    .map(([, time, name, detail]) => ({ time: Date.parse(time), name, detail: detail.trim() }));
  if (events[0]?.name !== "BEGIN") throw new Error("This log does not start with BEGIN, so the shift cannot be described.");
  const parts = [];
  for (const event of events) {
    if (event.name === "BEGIN" || event.name === "RESUME") parts.push([]);
    parts.at(-1).push(event);
  }
  const spans = parts.map(part => ({ from: part[0].time, to: part.at(-1).time }));
  return { events, unread: lines.length - events.length, stops: spans.slice(1).map((span, i) => ({ last: spans[i].to, resumed: span.from })),
    saved: events.filter(({ name }) => name === "SAVED"), finished: events.at(-1).name === "END",
    start: events[0].time, last: events.at(-1).time, longest: Math.max(...spans.map(({ from, to }) => to - from)) };
}

/** Groups the same finding across rounds. `rounds` must be in order. */
export function groupFindings(rounds) {
  const seen = new Map();
  for (const packet of rounds) {
    const lines = referenceLines(packet);
    for (const [i, { finding }] of explain(packet).entries()) {
      const key = fingerprint(finding);
      const entry = seen.get(key) ?? { line: lines[i][2].toUpperCase() + lines[i].slice(3), first: packet.round, count: 0 };
      seen.set(key, { ...entry, count: entry.count + 1 });
    }
  }
  return [...seen.values()];
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const paragraph = text => `<p>${esc(text)}</p>`;

const failures = rounds => rounds.reduce((sum, { clean }) => sum + clean.disagreements.length + clean.violations.length, 0);

function headline(groups, rounds, finished) {
  if (!rounds.length) return "No round data to read";
  if (failures(rounds)) return "The self-check failed. Look at that first";
  if (groups.length) return `${plural(groups.length, "disagreement")} for a person to check`;
  return finished ? "No disagreements found" : "No disagreements found so far";
}

function findingItem({ line, first, count }, rounds) {
  return `<li><b>${esc(line)}</b><br>First seen in round ${first}. Seen in ${count} of ${plural(rounds, "round")} read.</li>`;
}

function statusLines(shift) {
  const state = shift.finished ? `Finished at ${clock(shift.last)}.` : `Not finished when this page was written. Last entry ${clock(shift.last)}.`;
  const stops = shift.stops.map(({ last, resumed }) => `Stopped after ${clock(last)} and resumed at ${clock(resumed)}.`);
  return [state, ...stops, `Longest stretch without a stop: ${duration(shift.longest)}. ${plural(shift.saved.length, "report")} saved.`];
}

function notes(shift, rounds) {
  const failed = failures(rounds);
  const old = rounds.filter(({ weight }) => !weight).length;
  const noArea = rounds.filter(({ weight, area }) => weight && !area).length;
  return [
    failed ? `Self-check failed ${plural(failed, "time")}. Do not trust these findings yet.` : `Self-check: no failures in ${plural(rounds.length, "round")} read.`,
    ...(rounds.length < shift.saved.length ? [`Round data is missing for ${plural(shift.saved.length - rounds.length, "report")}.`] : []),
    ...(old ? [`${plural(old, "round")} came from a version without the ideal-weight comparison, so it was not checked there.`] : []),
    ...(noArea ? [`${plural(noArea, "round")} came from a version without the surface-area comparison, so it was not checked there.`] : []),
    ...(shift.unread ? [`${plural(shift.unread, "log line")} could not be read.`] : [])
  ];
}

function timeline({ events }) {
  const shown = { BEGIN: "Start", RESUME: "Resumed", END: "End" };
  const items = events.filter(({ name }) => name === "SAVED" || shown[name]).map(({ time, name, detail }) => {
    const label = shown[name] ?? "Report " + (/^reports (\d+)/.exec(detail)?.[1] ?? "?");
    return `<li${name === "RESUME" ? " class=stop" : ""}><b>${label}</b> <time datetime="${new Date(time).toISOString()}">${clock(time)}</time></li>`;
  });
  return `<ol>${items.join("")}</ol>`;
}

const STYLE = `:root{color-scheme:light dark;--b:#f4f4ef;--t:#172e3b;--c:#fff;--l:#cfd8da;--w:#994320}
@media(prefers-color-scheme:dark){:root{--b:#0f1c24;--t:#e6eef0;--c:#182a34;--l:#38505c;--w:#ffb088}}
*{box-sizing:border-box}body{margin:0 auto;max-width:760px;padding:28px 18px;background:var(--b);color:var(--t);font:17px/1.5 system-ui,sans-serif}
h1{font:normal clamp(30px,6vw,46px)/1.12 Georgia,serif;margin:6px 0 10px}h2{font-size:19px;margin:0 0 8px}p{margin:6px 0}
section{background:var(--c);border:1px solid var(--l);border-radius:12px;padding:18px 20px;margin:16px 0}ul{margin:0;padding-left:20px}li+li{margin-top:10px}
ol{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0}ol li,ol li+li{margin:0;border:1px solid var(--l);border-radius:8px;padding:5px 9px;font-size:14px}
ol b,time{display:block}ol .stop{border:2px solid var(--w);color:var(--w)}`;

export function morningPage(id, shift, rounds) {
  const groups = groupFindings(rounds);
  const findings = groups.length ? `<section><h2>Needs you</h2><ul>${groups.map(group => findingItem(group, rounds.length)).join("")}</ul></section>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Morning report | Second Opinion</title><style>${STYLE}</style></head><body><main>
<p>Second Opinion, morning report. Times are UTC, ${new Date(shift.start).toISOString().slice(0, 10)}.</p><h1>${headline(groups, rounds, shift.finished)}</h1>
<p>Synthetic inputs only. No medical advice. Nothing was fixed or merged.</p>
${findings}
<section><h2>The shift</h2>${statusLines(shift).map(paragraph).join("")}${timeline(shift)}</section>
<section><h2>Before you rely on this</h2>${notes(shift, rounds).map(paragraph).join("")}</section>
<p><small>${esc(id)}</small></p></main></body></html>
`;
}
