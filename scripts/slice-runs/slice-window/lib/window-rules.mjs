// @level domain
// Roadkeeper — the slice window from the tracker's events: from the slice's `active` label to the later of the spec's
// close and the slice giving the label up, naming each other issue labelled `active` inside it. Each event comes as
// its facts (read-timelines.mjs's): { time, isActiveAdded, isActiveRemoved, issue, closedSource, comment, isClose,
// isReopen }.

// The closed issues an issue's timeline `events` says reference it, the spec `spec` itself left out: by number.
export function findClosedReferences(events, spec) {
  return [...new Set(events.map((e) => e.closedSource).filter((n) => n !== null && n !== spec))];
}

// The specs an issue's timeline `events` says it was closed specced in, by number, in its comments' order: each
// comment "specced in #<N>", when the issue was closed; none when it was not.
function listSpecsNamed(events) {
  if (!events.some((e) => e.isClose)) return [];
  return events.map((e) => /\bspecced in #(\d{1,9})\b/i.exec(e.comment ?? "")).filter(Boolean).map((said) => Number(said[1]));
}

// Whether an issue's timeline `events` says it was closed specced in `spec`.
export const isSpeccedIn = (events, spec) => listSpecsNamed(events).includes(spec);

// The spec an issue's timeline `events` first says it was closed specced in, by its number, or null when none.
export const findSpecOf = (events) => listSpecsNamed(events)[0] ?? null;

// The time the slice's issues, each with its own timeline, gave up `active`, in milliseconds: the latest of their last
// `active` events, when each took it off; null while one still holds it, or when none was ever taken off. A slice that
// takes it back after giving it up is counted to its last give-up.
export function findActiveGivenUp(...timelines) {
  const lasts = timelines.map((events) => events.filter((e) => (e.isActiveAdded || e.isActiveRemoved) && Number.isFinite(e.time))
    .sort((a, b) => a.time - b.time).at(-1)).filter(Boolean);
  if (!lasts.length || lasts.some((e) => e.isActiveAdded)) return null;
  return Math.max(...lasts.map((e) => e.time));
}

// The time the spec's timeline `events` says it was last closed, in milliseconds (where a pull request closes it, its
// merge); null when it was never closed or was reopened after.
export function findSpecClose(events) {
  const last = events.filter((e) => (e.isClose || e.isReopen) && Number.isFinite(e.time)).sort((a, b) => a.time - b.time).at(-1);
  return last?.isClose ? last.time : null;
}

// The first time `active` was added on any of the timelines, in milliseconds, or null when it never was.
export function findFirstActive(...timelines) {
  const times = timelines.flat().filter((e) => e.isActiveAdded).map((e) => e.time).filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

// The slice's issues, by number, named as the window's line says them: each number after "#", joined by " or ".
export const nameSliceIssues = (issues) => issues.map((n) => `#${n}`).join(" or ");

// The other issues labelled inside the window, said after its end: "; labelled active inside it: #<number> at <time>, …",
// each time as ISO; "" for none.
function nameLabelledInside(labelledInside) {
  if (!labelledInside.length) return "";
  const named = labelledInside.map(({ issue, time }) => `#${issue} at ${new Date(time).toISOString()}`).join(", ");
  return `; labelled active inside it: ${named}`;
}

// The window's sentence, from its slice's `issues`, the words of its `ending` and the other issues `labelledInside` it
// (findLabelledInside's): opened at the label, or, given the `session` whose owner's message opened it, at that
// message; `session` null for the label.
export function describeWindow({ issues, ending, labelledInside }, session) {
  const named = nameSliceIssues(issues);
  const inside = nameLabelledInside(labelledInside);
  if (session === null) return `from the first active label of ${named} ${ending}${inside}`;
  return `from the owner's last message before the first active label of ${named}, in ${session}, ${ending}${inside}`;
}

// Whether a page of the repository's events, newest first, reaches back before `start`.
export const reachesBefore = (page, start) => page.some((e) => e.time < start);

// The window's end after its start: the later of the spec's close at `closed` and the slice giving up `active` at
// `givenUp` (each null when it has not happened), else `now` while the spec is open and the slice holds the label;
// { end, ending }, `ending` the words saying the end, for the spec `spec`.
export function chooseWindowEnd({ closed, givenUp, now }, spec) {
  const isClosedLast = closed !== null && (givenUp === null || closed >= givenUp);
  if (isClosedLast) return { end: closed, ending: `to #${spec}'s close` };
  if (givenUp !== null) return { end: givenUp, ending: "to when the slice's active label was taken off" };
  return { end: now, ending: "to now" };
}

// Each issue not of the slice (`sliceIssues`, by number) labelled `active` after `from` and up to `to`, from the
// repository's events: [{ issue, time }], each issue once at its first label inside, by time.
export function findLabelledInside(events, { from, to }, sliceIssues) {
  const firsts = new Map();
  const isInside = (e) => e.time > from && e.time <= to;
  const isOtherIssue = (e) => e.issue !== null && !sliceIssues.includes(e.issue);
  const isOtherLabelInside = (e) => e.isActiveAdded && isInside(e) && isOtherIssue(e);
  const inside = events.filter(isOtherLabelInside).sort((a, b) => a.time - b.time);
  for (const e of inside) if (!firsts.has(e.issue)) firsts.set(e.issue, { issue: e.issue, time: e.time });
  return [...firsts.values()];
}
