// @level presentation
// Roadkeeper — the tidy-up page: one self-contained HTML file, no script, drawn from a run record (run-record.mjs's)
// and what the summary decides of it (run-summary.mjs): how the run ended and any wait on a question, the counts
// jumping to their sections, the undo steps, then landed, building now, skipped, red, cut off, waiting for the next run,
// the questions waited on, the calls refused, and the cost. Its colours are the design token file's, inlined before its
// own style. Every text from the record is escaped where it is rendered.

import { plural } from "../../_text.mjs";
import { escapeHtml } from "../../_words.mjs";
import { countRunMinutes, countWaitedMinutes, decideEnding, sortIntoSections } from "../lib/run-summary.mjs";
import { drawQuestionCard, drawSectionBody, sayLength } from "./lib/run-page-cards.mjs";
import { nameRun, readWeeklyWindow } from "../lib/run-record.mjs";

// the page's own style: the token file's names only
const PAGE_STYLE = `body { margin: 0; background: var(--ground); color: var(--ink); font: 15px/1.5 var(--body); }
main { max-width: 860px; margin: 0 auto; padding: 24px 20px 64px; }
h1 { font: 600 28px/1.2 var(--display); margin: 0 0 4px; }
h2 { font: 600 20px/1.3 var(--display); margin: 32px 0 8px; border-bottom: 1px solid var(--line); padding-bottom: 4px; }
a { color: var(--accent); }
.lede { margin: 0 0 4px; }
.sub { color: var(--muted); margin: 0 0 16px; }
.ending { background: var(--warn-soft); border-radius: 6px; padding: 8px 12px; margin: 12px 0; }
.counts { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0; }
.count { background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 6px 12px; color: var(--ink); text-decoration: none; }
.count:hover { border-color: var(--accent); }
.count b { font: 600 20px var(--display); margin-right: 4px; }
.count.done b { color: var(--done); } .count.warn b { color: var(--warn); } .count.bad b { color: var(--bad); }
.steps { background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 10px 16px; }
.steps ol { margin: 4px 0 8px; padding-left: 20px; }
.steps > :last-child { margin-bottom: 0; }
.card { background: var(--paper); border: 1px solid var(--line); border-left: 4px solid var(--card-edge); border-radius: 6px; padding: 12px 16px; margin: 10px 0; }
.card > :last-child { margin-bottom: 0; }
.card.landed { border-left-color: var(--done); } .card.skipped { border-left-color: var(--planned); }
.card.red { border-left-color: var(--bad); } .card.cut { border-left-color: var(--warn); } .card.wait { border-left-color: var(--accent); }
.card h3 { font: 600 16px/1.3 var(--body); margin: 0 0 4px; }
.meta { color: var(--muted); font-size: 13px; margin: 0 0 6px; }
.tag { display: inline-block; background: var(--chip); border-radius: 4px; padding: 0 6px; font-size: 12px; color: var(--ink); margin-right: 4px; }
.tag.again { background: var(--warn-soft); }
code, pre { font: 13px/1.45 var(--mono); }
pre { background: var(--ground); border: 1px solid var(--line); padding: 8px 10px; border-radius: 4px; overflow-x: auto; margin: 6px 0; }
.del { color: var(--bad); } .add { color: var(--done); }
.undo code { background: var(--accent-soft); padding: 2px 6px; border-radius: 4px; }
details summary { cursor: pointer; color: var(--accent); }
.next { margin: 6px 0 0; }`;

// the questions' sections, after the items' (run-summary.mjs's ITEM_SECTIONS), in their shape: a section per kind,
// each counting its own
const QUESTION_SECTIONS = [
  { id: "waited", kind: "prompt", heading: "Waited on a question", countWords: "waited on a question", colour: "warn" },
  { id: "refused", kind: "refusal", heading: "Refused calls", countWords: "refused", colour: "warn" },
];

// The lede's ending, after its start: how the run ended, or what it does now; `landed` the items landed.
function sayEnding(record, landed) {
  const ended = `Ended ${record.end}`;
  const words = new Map([
    ["running", `Running; this page is rewritten after every item. ${landed} landed so far.`],
    ["stopped", `${ended}: you stopped it.`],
    ["nothing to do", `${ended}: its list was empty. The sources found nothing the rule takes.`],
    ["nothing landed", `${ended}: nothing landed; every item it took went red or was skipped.`],
    ["empty", `${ended}: its list was empty.`],
  ]);
  return words.get(decideEnding(record));
}

// The sub line: what the run read, where its review started, and the page of the run before it linked.
function drawSubLine(record) {
  const from = record.from.run ? `the run of ${escapeHtml(record.from.run)}` : `${escapeHtml(record.from.release)}, the last release`;
  const read = record.read.length
    ? `It read ${record.read.map(escapeHtml).join(", ")}, and a review of what changed since ${from}.`
    : `It has read no source yet; its review reads what changed since ${from}.`;
  const earlier = record.earlier === null ? ""
    : ` The run before it: <a href="${escapeHtml(nameRun(record.earlier))}.html">${escapeHtml(record.earlier)}</a>.`;
  return `<p class="sub">${read}${earlier}</p>`;
}

// The box saying the run's wait on questions auto mode asked, or "" when it waited on none.
function drawWaitBox(record) {
  const open = record.questions.find((q) => q.kind === "prompt" && q.until === null);
  const waited = countWaitedMinutes(record);
  if (!open && !waited) return "";
  const wait = open ? `It waits now, since ${escapeHtml(open.from)},` : `It waited ${sayLength(waited)} of its ${sayLength(countRunMinutes(record))}`;
  return `<p class="ending"><strong>${wait}</strong> on a question auto mode asked. See <a href="#waited">Waited on a question</a>.</p>`;
}

// The counts, one per section shown, each jumping to it.
function drawCounts(shown) {
  const counts = shown.map(({ id, count, countWords, colour }) =>
    `<a class="count${colour ? ` ${colour}` : ""}" href="#${id}"><b>${count}</b>${countWords}</a>`);
  return `<div class="counts">\n${counts.join("\n")}\n</div>`;
}

// The steps: undoing a landing, when any landed, with the plugin's green command `greenCommand`, and asking for a
// candidate, when any was skipped; "" for neither.
function drawSteps(record, sections, greenCommand) {
  const has = (id) => sections.some((s) => s.id === id && s.count);
  const undo = has("landed") ? `<strong>To undo a landing:</strong>
<ol>
<li>Find its card under Landed.</li>
<li>Run its Undo commands in this project, in their order.</li>
<li>Run the green: <code>${escapeHtml(greenCommand)}</code>.</li>
<li>Once it ends green, run <code>git push</code>.</li>
</ol>` : "";
  const skipped = record.items.find((i) => i.outcome === "skipped");
  const ask = skipped ? `<p><strong>To make a skipped item a candidate:</strong> in a session, say "make tidy-up item ${skipped.number} of the run of ${escapeHtml(record.start)} a candidate".</p>` : "";
  return undo || ask ? `<div class="steps">\n${undo}\n${ask}\n</div>` : "";
}

// The sections shown, of the item sections `sorted` (run-summary.mjs's sortIntoSections) and the questions', each
// { id, heading, countWords, colour, items, count }, a question section's items its questions: a section with items,
// and Landed always but when the run had nothing to do.
function pickShownSections(record, sorted) {
  const isLandedKept = decideEnding(record) !== "nothing to do";
  const questions = QUESTION_SECTIONS.map((s) => {
    const items = record.questions.filter((q) => q.kind === s.kind);
    return { ...s, items, count: items.length };
  });
  const isShown = (s) => s.count > 0 || (s.id === "landed" && isLandedKept);
  return [...sorted, ...questions].filter(isShown);
}

// A token count as the cost line says it: "12.8 B tokens", "4.1 M tokens", "830 k tokens", "120 tokens", or that none
// was counted.
export function sayTokenCount(tokens) {
  if (tokens === null) return "tokens not counted";
  if (tokens >= 1e9) return `${(tokens / 1e9).toFixed(1)} B tokens`;
  if (tokens >= 1e6) return `${(tokens / 1e6).toFixed(1)} M tokens`;
  return tokens >= 1e3 ? `${Math.round(tokens / 1e3)} k tokens` : `${tokens} tokens`;
}

// A limit window's share, as the cost line says it: a whole percent.
const sayShare = (window) => `${Math.round(window.used_percentage)}%`;

// The plan's share the run used: the weekly limit's at the run's start and end; its reset said in place of the
// difference when the end reading's reset time is a later one; "plan use not read" when either reading is missing.
function sayPlanShare({ planStart, planEnd }) {
  if (planStart === null || planEnd === null) return "plan use not read";
  const [start, end] = [readWeeklyWindow(planStart), readWeeklyWindow(planEnd)];
  if (end.resets_at > start.resets_at) return "the weekly window reset during the run";
  return `weekly limit ${sayShare(start)} → ${sayShare(end)}`;
}

// The cost line: the run's length, its tokens, the plan's share it used, builders, the greens it ran, and reviews,
// each as the record counts it.
function sayCost(record) {
  const length = countRunMinutes(record);
  const { tokens, builders, greens, reviews } = record.cost;
  const took = length === null ? "Running" : sayLength(length);
  const counts = `${plural(builders, "builder")}, ${plural(greens, "green")} run, ${plural(reviews, "review")}`;
  return `${took}; ${sayTokenCount(tokens)}; ${sayPlanShare(record.cost)}; ${counts}.`;
}

// A section's heading and body.
function drawSection(record, section, firstSkipped) {
  const heading = `<h2 id="${section.id}">${section.heading} (${section.count})</h2>`;
  if (section.kind) return `${heading}\n${section.items.map(drawQuestionCard).join("\n")}`;
  return `${heading}\n${drawSectionBody(record, section, firstSkipped)}`;
}

// The page's HTML for `record`, with `firstSkipped` (run-summary.mjs's findSkippedAgain) and the plugin's parts: the
// design token file's text, `designTokensCss`, and its green command, `greenCommand`.
export function drawRunPage(record, firstSkipped, { designTokensCss, greenCommand }) {
  const date = escapeHtml(record.start);
  const sorted = sortIntoSections(record);
  const landed = sorted.find((s) => s.id === "landed").count;
  const sections = pickShownSections(record, sorted);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tidy-up, run of ${date}</title><style>${designTokensCss}\n${PAGE_STYLE}</style></head>
<body><main>
<h1>Tidy-up, run of ${date}</h1>
<p class="lede" data-ending="${escapeHtml(decideEnding(record))}">Started ${escapeHtml(record.start)}. <strong>${escapeHtml(sayEnding(record, landed))}</strong></p>
${drawSubLine(record)}
${drawWaitBox(record)}
${drawCounts(sections)}
${drawSteps(record, sections, greenCommand)}
${sections.map((s) => drawSection(record, s, firstSkipped)).join("\n")}
<h2 id="cost">What the run cost</h2>
<p class="cost">${escapeHtml(sayCost(record))}</p>
</main></body></html>
`;
}
