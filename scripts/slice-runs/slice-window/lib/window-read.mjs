// @level application
// Roadkeeper — the slice window of a spec as the tracker marks it, before the module's entry opens it at the owner's
// message (find-owners-message.mjs), read from the tracker its caller opens: it starts at the earlier `active`
// label of the spec and of the issue closed "specced in #<spec>", and ends at the later of the spec's close and the
// slice giving up `active`, else now, naming each other issue labelled `active` inside it. An issue closed specced in another is
// refused, naming that spec; only a comment by the repository's owner, a member or a collaborator names one
// (read-timelines.mjs). A failed tracker read is thrown to the caller.

import { chooseWindowEnd, findActiveGivenUp, findClosedReferences, findFirstActive, findLabelledInside, findSpecClose, findSpecOf,
  isSpeccedIn, nameSliceIssues, reachesBefore } from "./window-rules.mjs";

const BUDGET = 120000; // milliseconds the tracker's reads may take in all
const MAX_TIMELINE = 1000; // events of one issue's timeline read, ten pages
const MAX_REFERENCES = 20; // closed issues referencing the spec read for the one specced in it
const MAX_EVENTS = 10000; // the repository's events read back to the window's start, a hundred pages

// The issue specced in `spec`, among the closed issues its timeline says reference it: { number, events }, or null.
function findSpeccedFrom(tracker, spec, specEvents) {
  for (const number of findClosedReferences(specEvents, spec).slice(0, MAX_REFERENCES)) {
    const events = tracker.timeline(number, MAX_TIMELINE);
    if (isSpeccedIn(events, spec)) return { number, events };
  }
  return null;
}

// The other issues labelled `active` inside the window `{ from, to }` (findLabelledInside's), from the repository's
// events read back to its start: { labelledInside } or { refused }.
function readLabelledInside(tracker, window, sliceIssues) {
  const read = tracker.events(MAX_EVENTS, (page) => reachesBefore(page, window.from));
  if (read.capped) return { refused: `the tracker's last ${MAX_EVENTS} events do not reach back to the window's start; give the times by hand` };
  return { labelledInside: findLabelledInside(read.items, window, sliceIssues) };
}

// The slice window of `spec` in the tracker `openTracker(budget)` opens for reads taking `budget` milliseconds in all,
// ending at `now` while the spec is open and the slice holds `active`: { window: { from, to, issues, ending,
// labelledInside } } or { refused }, `issues` the slice's by number, `ending` the words saying its end,
// `labelledInside` the other issues labelled `active` inside it (findLabelledInside's); a failed read throws. The tracker it opens reads `timeline(number, cap)`, an issue's
// timeline, and `events(cap, isEnough)`, the repository's events, newest first, { items, capped }, each event as
// window-rules.mjs's facts.
export function readTrackedWindow(openTracker, spec, now) {
  const tracker = openTracker(BUDGET);
  const specEvents = tracker.timeline(spec, MAX_TIMELINE);
  const specOf = findSpecOf(specEvents);
  if (specOf !== null && specOf !== spec) return { refused: `give #${specOf}: #${spec} was specced in it` };
  const slice = findSpeccedFrom(tracker, spec, specEvents);
  const sliceEvents = slice ? slice.events : [];
  const start = findFirstActive(specEvents, sliceEvents);
  const sliceIssues = slice ? [slice.number, spec] : [spec];
  if (start === null) return { refused: `no active label was ever added to ${nameSliceIssues(sliceIssues)}` };
  const givenUp = findActiveGivenUp(specEvents, sliceEvents);
  const { end, ending } = chooseWindowEnd({ closed: findSpecClose(specEvents), givenUp, now }, spec);
  const inside = readLabelledInside(tracker, { from: start, to: end }, sliceIssues);
  if (inside.refused) return inside;
  return { window: { from: start, to: end, issues: sliceIssues, ending, labelledInside: inside.labelledInside } };
}
