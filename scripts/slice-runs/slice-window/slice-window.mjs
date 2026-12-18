// @level main
// Roadkeeper — the slice window of a spec: read from the tracker its caller's opener opens (lib/window-read.mjs), each
// event read as the window's facts (lib/read-timelines.mjs), a failed read said as a refusal
// (lib/build-read-failure-line.mjs); and the window's sentence (lib/window-rules.mjs).

import { buildReadFailureLine } from "./lib/build-read-failure-line.mjs";
import { readTimelines } from "./lib/read-timelines.mjs";
import { readTrackedWindow } from "./lib/window-read.mjs";

export { describeWindow } from "./lib/window-rules.mjs";

// The slice window of `spec` in the tracker `openTracker(budget)` opens (scripts/tracker/tracker.mjs's openTrackerRead, for
// reads taking `budget` milliseconds in all), ending at `now` while the spec is open and the slice holds `active`:
// { window: { from, to, issues, ending, labelledInside } } (window-read.mjs's) or { refused }, a failed read or an
// opener that throws said as a refusal.
export function readSliceWindowFrom(openTracker, spec, now) {
  try {
    return readTrackedWindow((budget) => readTimelines(openTracker(budget)), spec, now);
  } catch (e) {
    return { refused: buildReadFailureLine(e) };
  }
}
