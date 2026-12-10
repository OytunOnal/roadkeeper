// @level presentation
// Roadkeeper — test cases' lines, as the tools show them (case-outcomes.mjs): their outcomes counted, listed by file,
// a changed case named with why on each tree it failed, went unknown or was skipped, and a file stopped early said.
// Text from the run is shown with its controls replaced, cut.

import { controlsReplaced, cutAt, plural, readerLines } from "../../_text.mjs";
import { OUTCOMES_WITH_DETAIL, UNKNOWN, outcomesOf } from "./case-outcomes.mjs";

const NAME_SHOWN = 300;   // characters of a file's or a case's name shown
const REASON_SHOWN = 300; // characters of a changed case's reason shown: one line under its case's line
const DETAIL_SHOWN = 600; // characters of a failing case's detail shown, as tests/_case.py shows it
const DETAIL_INDENT = "      "; // under its case line, deeper than any case line

const shown = (text) => cutAt(controlsReplaced(text), NAME_SHOWN);

// The counts of the cases' outcomes, as a line's end; the unknown only when there is one.
export function counted(cases) {
  const of = (outcome) => cases.filter((c) => c.outcome === outcome).length;
  const unknown = of(UNKNOWN) ? `, ${of(UNKNOWN)} unknown` : "";
  return `${plural(cases.length, "case")}, ${of("PASS")} pass, ${of("FAIL")} fail, ${of("SKIP")} skip${unknown}`;
}

// A case's lines: its outcome and name, then a failing or skipped case's detail.
function caseLines(c) {
  const showsDetail = OUTCOMES_WITH_DETAIL.has(c.outcome) && c.detail;
  const detail = showsDetail ? c.detail.slice(0, DETAIL_SHOWN).split("\n") : [];
  return [`  ${c.outcome} ${shown(c.name)}`, ...detail.map((l) => DETAIL_INDENT + controlsReplaced(l))];
}

// A crash's text from the run as a line shows it: cut at DETAIL_SHOWN, its controls replaced.
export const showCrashText = (text) => controlsReplaced(cutAt(text, DETAIL_SHOWN));

// A file's line: its name, and the crash or early stop its cases are unknown by.
function fileLine(file, inFile) {
  const crashed = inFile.find((c) => c.outcome === UNKNOWN);
  const name = shown(file) || "(no file named)";
  if (crashed?.stopped) return `${name}: stopped early, its cases unknown`;
  return crashed ? `${name}: crashed, its cases unknown: ${showCrashText(crashed.detail)}` : name;
}

// The cases' lines, under their files' lines in the order each file came first.
export function listedByFile(cases) {
  const byFile = new Map();
  for (const c of cases) {
    if (!byFile.has(c.file)) byFile.set(c.file, []);
    byFile.get(c.file).push(c);
  }
  return [...byFile].flatMap(([file, inFile]) => [fileLine(file, inFile), ...inFile.flatMap(caseLines)]);
}

// The words counting a stopped file's cases read, all unknown.
const sayUnknownCount = (count, name) =>
  (count === 1 ? `the 1 case read from ${name} is unknown` : `the ${count} cases read from ${name} are unknown`);

// What says a test file stopped early (early-stops.mjs' stop { file, code, testLine, callPlace }, `count` the cases
// read from it): { step, found }, `step` the test file's line to change, else the call's own place, else the file
// alone; `found` what stopped it.
export function sayStop({ file, code, testLine, callPlace, count }) {
  const name = shown(file), unknown = sayUnknownCount(count, name);
  if (testLine) return {
    step: `change ${name}:${testLine} so the case there runs the code calling process.exit in a child process, or so that code returns instead`,
    found: `${name} called process.exit(${code}) at line ${testLine} and stopped before its last case; ${unknown}` };
  if (callPlace) {
    const place = `${shown(callPlace.path)}:${callPlace.line}`;
    return {
      step: `change ${place} so its process.exit call no longer runs under ${name}'s cases: make that code return, or start it in a child process`,
      found: `${name} stopped before its last case: process.exit(${code}) ran at ${place}, outside any line of ${name}; ${unknown}` };
  }
  return {
    step: `find the code under ${name}'s cases that calls process.exit and make it return, or start it in a child process`,
    found: `${name} stopped before its last case: process.exit(${code}) ran with no line of ${name} on its stack; ${unknown}` };
}

// The two lines saying a test file stopped early (sayStop), the step first, each starting with `label`.
export function listStopLines(stop, label) {
  const { step, found } = sayStop(stop);
  return [`${label}: ${step}`, `${label}: ${found}`];
}

const said = (outcomes) => outcomes.join(" ") || "none";

// The line naming a case whose outcomes differ between the base and today.
function differenceLine(was, now) {
  const files = was.file === now.file ? was.file : `${was.file} -> ${now.file}`;
  const named = [files, was.id].filter(Boolean).map(shown).join(" ");
  return `${named}: base ${said(outcomesOf(was))}, working tree ${said(outcomesOf(now))}`;
}

// A tree's reason for a case, shown on one line: its first failed, unknown or skipped outcome's, blank lines dropped,
// line breaks read as spaces, controls replaced, cut, the cut's end trimmed; "" for none.
function treeReason(entry) {
  const first = entry.runs.find((run) => run.reason !== null)?.reason ?? "";
  return cutAt(controlsReplaced(readerLines(first).filter((l) => l.trim()).join(" ")), REASON_SHOWN).trimEnd();
}

// The lines under a changed case saying why, a tree's each led by its name; one led by `both trees` when they agree.
function reasonLines(was, now) {
  const baseReason = treeReason(was), todayReason = treeReason(now);
  if (baseReason && baseReason === todayReason) return [`${DETAIL_INDENT}both trees: ${baseReason}`];
  const byTree = [["base", baseReason], ["working tree", todayReason]].filter(([, reason]) => reason);
  return byTree.map(([tree, reason]) => `${DETAIL_INDENT}${tree}: ${reason}`);
}

// A changed case's lines (case-outcomes.mjs's changedCases, [was, now]): its line naming it, then why on each tree.
export const differenceLines = ([was, now]) => [differenceLine(was, now), ...reasonLines(was, now)];
