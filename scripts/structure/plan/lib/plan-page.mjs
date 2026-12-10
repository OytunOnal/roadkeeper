// @level presentation
// Roadkeeper — the plan page's two drawings: a spec's plan laid on the structure (plan-sides.mjs) and each side drawn by
// the Architecture tab's code as a still drawing, every module a box of its own, the after side's planned parts marked. Pure: the files read (plan-files.mjs)
// in, the drawings' parts and the spec's heading out; the page around them is The Road's to write.
//
// The spec is the tracker's text, as `gh issue view <N> --json number,title,body` writes it: read as JSON, its body read
// as the plan's drawing reads it (plan-lines.mjs, planRead), its title and a planned module's words cut to a cap; the
// drawing escapes what it renders.

import { architectureTab } from "../../architecture-tab/architecture-tab.mjs";
import { grouped } from "../../lib/cut-lines.mjs";
import { parseJsonText } from "../../lib/parse-json-text.mjs";
import { controlsReplaced, cutAt } from "../../../_text.mjs";
import { judgingOptions, rulings } from "../../lib/rulings.mjs";
import { structureModel } from "../../lib/structure-model.mjs";
import { drawingUnread, planRead } from "./plan-lines.mjs";
import { flattenModules, planSides } from "./plan-sides.mjs";
import { MAX_DRAWN } from "./slice-plan.mjs";

// a spec's title shown in the page's heading: an issue's title is a line, this is far past one
const TITLE_SHOWN = 200;
// a planned module's words in its box: at most this many characters, three lines' worth
const WORDS_SHOWN = 120;
// a line of those words: about the width of a box's widest line of 12px text
const WORDS_LINE = 40;
// what a spec that is not gh's JSON is told
const NOT_AN_ISSUE = "unread    the spec is not an issue as `gh issue view <N> --json number,title,body` writes it: write it so, then run page again";

// The plan page's parts, from the files read, its drawings under the page's `cap`, which one plan's boxes are far
// under: { page: { number, heading, cut, before, after }, lines, failed }, each side
// the Architecture tab's still drawing ({ html, css, js, joint, key }, joint and key what the page joining them writes), its cut
// keeping the plan's arrows first, and `cut` { neighbours, boxes }, how many neighbours the cap of `boxes` boxes left
// out; or { lines, failed } and no page: the lines unread, failed, as the plan's drawing says them; the one line saying
// the plan adds or moves no module or arrow and names no seam; or, failed, the one line saying the boxes the plan
// names alone are past the cap and to split it.
export function planPageParts(files, cap) {
  const issue = files.spec == null ? null : readSpecIssue(files.spec);
  if (issue && issue.why) return { lines: [issue.why, "plan: unread"], failed: true };
  const read = planRead({ ...files, spec: issue && issue.body });
  if (read.stop) return { lines: read.stop, failed: true };
  const unread = drawingUnread(read);
  if (unread.length) return { lines: [...grouped(unread), "plan: unread"], failed: true };
  const sides = planSides(read.plan, read.head, parseJsonText(files.js));
  if (!sides.changes && !sides.seams) return { lines: ["plan: it adds or moves no module, file or arrow and names no seam, so no page is drawn"], failed: false };
  if (sides.named > MAX_DRAWN) return { lines: [`plan: split the plan into slices naming at most ${MAX_DRAWN} modules and files each: this one names ${sides.named}, too many to draw whole, so no page is drawn`], failed: true };
  const words = Object.assign(Object.create(null), Object.fromEntries(Object.entries(sides.words).map(([p, w]) => [p, wrapWords(w)])));
  const before = drawSide(files.md, sides.before, { cap, filesLeftOut: sides.leftOut, keptFirst: sides.kept });
  const planned = { ...sides.marks, markedBefore: before.marked };
  return {
    page: {
      number: issue.number, heading: `#${issue.number} ${shownText(issue.title, TITLE_SHOWN)}`, cut: { neighbours: sides.cut, boxes: MAX_DRAWN },
      before, after: drawSide(files.md, sides.after, { cap, filesLeftOut: sides.leftOut, moduleWords: words, planned, keptFirst: sides.kept }),
    },
    lines: [], failed: false,
  };
}

// The tracker's text as a page shows it, on one line: its controls replaced, cut at `max`; the page escapes it
const shownText = (text, max) => cutAt(controlsReplaced(text), max);

// The spec's text read as gh's JSON of an issue: { number, title, body }, or { why }, the line saying it is not one.
function readSpecIssue(text) {
  const value = parseJsonText(text);
  const reads = value && typeof value === "object" && Number.isInteger(value.number) && value.number > 0 && typeof value.title === "string" && typeof value.body === "string";
  return reads ? { number: value.number, title: value.title, body: value.body } : { why: NOT_AN_ISSUE };
}

// A planned module's words as its box's lines: cut to WORDS_SHOWN, then packed word by word into lines of at most
// WORDS_LINE characters, a longer word cut; none for no words.
function wrapWords(text) {
  const lines = [];
  for (const word of shownText(text, WORDS_SHOWN).split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1, joined = last < 0 ? null : `${lines[last]} ${word}`;
    if (joined !== null && joined.length <= WORDS_LINE) lines[last] = joined; else lines.push(word.slice(0, WORDS_LINE));
  }
  return lines;
}

// One side drawn: structure.json's shape `graph` read with the rules `md`, checked, every module made a box of its own,
// then drawn by the Architecture tab as a still drawing with `options` ({ cap, filesLeftOut, moduleWords, planned,
// keptFirst }); with `marked`, its boxes drawn red and orange, the after side's to compare.
function drawSide(md, graph, options) {
  const model = structureModel(md, JSON.stringify(graph));
  const check = rulings(model, judgingOptions());
  const part = architectureTab({ model: flattenModules(model), check, unread: [], atop: [] }, { sizeStep: 0, linkBase: "", drawing: "still", ...options });
  return { html: part.html, css: part.css, js: part.js, joint: part.joint, key: part.key, marked: part.marked };
}
