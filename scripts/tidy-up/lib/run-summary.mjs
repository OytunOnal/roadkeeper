// @level domain
// Roadkeeper — what the tidy-up page decides from a run record (run-record.mjs's) and the earlier runs' records: how
// the run ended, its items by section, the questions' waits, and "skipped again" with its first date. Pure: the records
// come read.

import { countMinutes } from "./run-record.mjs";

// The page's sections of items, in its order, the one map from an item's state to its section: each id, the heading's
// words, the words and colour class of its count, and which items it holds.
export const ITEM_SECTIONS = [
  { id: "landed", heading: "Landed", countWords: "landed", colour: "done", holds: (i) => i.state === "landed" },
  { id: "building", heading: "Building now", countWords: "building now", colour: "", holds: (i) => i.state === "building" },
  { id: "skipped", heading: "Skipped", countWords: "skipped", colour: "", holds: (i) => i.outcome === "skipped" },
  { id: "red", heading: "Red", countWords: "red", colour: "bad", holds: (i) => i.state === "red" },
  { id: "cut", heading: "Cut off", countWords: "cut off", colour: "warn", holds: (i) => i.state === "cut off" },
  { id: "waiting", heading: "Waiting for the next run", countWords: "waiting for the next run", colour: "", holds: (i) => i.state === "waiting" },
];

// Every item section of `record`, in the page's order, each with the items it holds and their count.
export function sortIntoSections(record) {
  return ITEM_SECTIONS.map((s) => {
    const items = record.items.filter(s.holds);
    return { ...s, items, count: items.length };
  });
}

// How the run ended, as the page tells it: running, stopped, "nothing to do" (no item taken), "nothing landed"
// (items taken, none landed) or empty (its list emptied after landings).
export function decideEnding(record) {
  if (record.ending !== "empty") return record.ending;
  const taken = record.items.filter((i) => i.outcome === "fixed");
  if (!taken.length) return "nothing to do";
  return taken.some((i) => i.state === "landed") ? "empty" : "nothing landed";
}

// The run's length in minutes, null while it runs.
export const countRunMinutes = (record) => (record.end === null ? null : countMinutes(record.end) - countMinutes(record.start));

// The minutes the run waited on the questions auto mode asked and someone answered or the run's end closed: a refusal
// waits none, a question still open is left out.
export function countWaitedMinutes(record) {
  const closed = record.questions.filter((q) => q.kind === "prompt" && q.until !== null);
  return closed.reduce((sum, q) => sum + countMinutes(q.until) - countMinutes(q.from), 0);
}

// The files a run skipped.
const skippedFiles = (record) => new Set(record.items.filter((i) => i.outcome === "skipped").map((i) => i.file));

// "Skipped again": for each item `record` skipped whose file the latest earlier run skipped too, the start of the first
// of the unbroken run of earlier runs skipping it; Map(file → YYYY-MM-DD HH:MM). `earlier` holds records in any order;
// those not started before `record` are left out. An item is matched across runs by its file: the run makes one item
// of a file's cards.
export function findSkippedAgain(record, earlier) {
  const before = earlier.filter((e) => countMinutes(e.start) < countMinutes(record.start))
    .sort((a, b) => countMinutes(b.start) - countMinutes(a.start))
    .map((e) => ({ start: e.start, skipped: skippedFiles(e) }));
  const firstSkipped = new Map();
  for (const file of skippedFiles(record)) {
    const unbroken = before.findIndex((run) => !run.skipped.has(file));
    const runs = unbroken === -1 ? before : before.slice(0, unbroken);
    if (runs.length) firstSkipped.set(file, runs[runs.length - 1].start);
  }
  return firstSkipped;
}
