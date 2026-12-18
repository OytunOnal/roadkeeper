#!/usr/bin/env node
// @level main
// Roadkeeper — the nudge (SessionStart hook).
//
// In a project with docs/roadkeeper/, reads from the tracker what its line counts, within the hook's time and writing no
// snapshot (scripts/tracker/tracker.mjs, readTrackerForCounts), or, when that read fails, the snapshot docs/roadkeeper/issues.json;
// redraws The Road from the snapshot on the default branch; then says in one line what The Road's model (scripts/road/)
// counts from that read and docs/roadkeeper/metrics.md: the current milestone when it is ready to close, the open issues no one has triaged, today's
// waiting-on-you issues with how many are late and the oldest known age, those set aside (waiting on something else
// first) apart, and the metric readings that are due: The Road's session line (scripts/road/road.mjs, sessionLine),
// the human's sentence as systemMessage, Claude's as additionalContext; and, on a line of its own in both, the newest
// tidy-up run's page not yet named (scripts/tidy-up/), by its path from the root, named once. Silent when there is
// nothing to say. Always exits 0.

import { fileURLToPath } from "node:url";
import { todayLocal } from "./_clock.mjs";
import { recordsDir } from "./_files.mjs";
import { roadModel, sessionLine } from "./road/road.mjs";
import { NAMED_PAGE_PATH, markNewestPageNamed } from "./tidy-up/tidy-up.mjs";
import { readTrackerForCounts } from "./tracker/tracker.mjs";
import { drawRoadAtHome, readInput, repoRoot } from "./_hook.mjs";

const ROAD = fileURLToPath(new URL("./road.mjs", import.meta.url)); // found from this file: a hook runs anywhere
const TRACKER_BUDGET = 40000; // milliseconds for the tracker; the hook has 60
const DRAW_TIMEOUT = 15000;   // milliseconds for the page
const NO_ISSUES = { issues: [], milestones: [] }; // the snapshot modelled when there is none
function main() {
  const input = readInput();
  const root = repoRoot(input.cwd || process.cwd());
  if (!root || !recordsDir(root)) return;

  const { snap, live, failure } = readTrackerForCounts(root, TRACKER_BUDGET);
  // the outcome goes unsaid: the page is The Road's to report, and the counts stand either way
  drawRoadAtHome(root, ROAD, { offline: true, timeout: DRAW_TIMEOUT });

  // with no snapshot the issues count none, and the due readings still count
  const today = todayLocal();
  const road = roadModel(root, snap || NO_ISSUES, today);
  // the snapshot's time as its file holds it, so the line names its day and age
  const { shown, given } = sessionLine(road, { live, snapshot: snap && { fetched: snap.fetched }, failure, today });
  const page = markPageNamedLine(root);
  const lines = (line) => [line, page].filter(Boolean).join("\n");
  if (!shown && !page) return;
  process.stdout.write(JSON.stringify({
    systemMessage: lines(shown),
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: lines(given) },
  }) + "\n");
}

// Marks the newest finished tidy-up run's page not yet named as named, and returns the line naming it; null when there is
// none. When the mark cannot be written, the line says so in fixed words, the page left for the next session.
function markPageNamedLine(root) {
  let page = null;
  try { page = markNewestPageNamed(root); } catch {
    return `Roadkeeper: make ${NAMED_PAGE_PATH} writable: the newest tidy-up run's page could not be marked named, so the next session names it again.`;
  }
  return page && `Roadkeeper: a tidy-up run's page is ready: open ${page} to see what landed, what was skipped and how to undo each landing.`;
}

try { main(); } catch { /* a nudge never stops a session */ }
