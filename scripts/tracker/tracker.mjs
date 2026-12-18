// @level infrastructure
// Roadkeeper — the tracker: read through `gh`, cleaned into one snapshot shape, kept in docs/roadkeeper/issues.json; its
// milestones renamed through `gh`. A read takes the issues, their parents, the milestones, and the timeline of each open
// issue in flight wearing `waiting-on-you`, for the day the label was last added; a page with no answer, or out of its
// call's time, is read once more. A list of issues or milestones that
// came back incomplete fails the read (checkIssuesWhole, checkMilestonesWhole); a timeline that did leaves that issue's
// day unread. The session line's read (readTrackerForCounts) takes only what the line counts, within the hook's time,
// and writes nothing.
//
// One snapshot rule: offline, after `gh` fails, and for the previous read that dates `seenAt`, the tree's own snapshot
// is read, else, in a linked worktree, its main checkout's (scripts/_git.mjs); a live read writes the tree's own,
// whole, unless a newer read is on disk. `gh` is found and run by scripts/_git.mjs's rule for an outside program; no
// `gh` found reads as `gh` failing. Every field of the snapshot is typed and cut, whether it came from `gh` a moment
// ago or from a file anyone could have edited.
//
// The module's entry, its one interface: everything under lib/ is private. Its parts: the calls
// (lib/start-tracker-read.mjs), gh's failures read (lib/classify-failure.mjs), the snapshot's shape
// (lib/clean-snapshot.mjs) and the snapshot file (lib/snapshot-file.mjs).

import { execFileSync } from "node:child_process";
import { findProgram } from "../_git.mjs";
import { WAITING_LABEL, inFlightWaitingOnYou } from "../_milestones.mjs";
import { cutAt } from "../_text.mjs";
import { FAILURE_KIND, makeIncompleteError } from "../_tracker-failure-kinds.mjs";
import { classifyFailure, ghError, isClearedByReadingAgain } from "./lib/classify-failure.mjs";
import { MAX_ISSUES, MAX_MILESTONES, cleanSnapshot, readIsoTime, readList, readPositiveInt } from "./lib/clean-snapshot.mjs";
import { readTreeSnapshot, stampSeen, writeSnapshotUnlessNewerOnDisk } from "./lib/snapshot-file.mjs";
import { GH_TIMEOUT, startTrackerRead } from "./lib/start-tracker-read.mjs";

export { SNAPSHOT, newerReadOnDisk } from "./lib/snapshot-file.mjs";

const GH_OUTPUT = 256 * 1024 * 1024;   // bytes one `gh` call may print: the count read's 2000 issues with their bodies fit
const PAGE_ALLOWANCE = 15000;          // milliseconds a full read gains per page read: the slowest page seen, 3.8 s, on a day 3.6 times slower

// The real runner: one `gh` call within the time it is given, `gh` found by findProgram (scripts/_git.mjs). A test
// hands readTracker an in-memory one instead.
function gh(args, root, left) {
  const program = findProgram("gh");
  if (!program) throw Object.assign(new Error("gh is not on the PATH"), { code: "ENOENT" });
  return execFileSync(program, args, {
    cwd: root, encoding: "utf8", timeout: left, maxBuffer: GH_OUTPUT,
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
}

const MAX_EVENTS = 1000; // events of an issue's timeline read, ten pages

// The last time `waiting-on-you` was added to issue `n`, from its timeline's `labeled` events read by `upTo`, or null
// when the read fails or finds none: its card then claims no age (road-model.mjs). A page served short reads as the
// end; one cut short that still holds an older `labeled` event cannot be told from a whole one, and that older day is
// taken: nothing GitHub sends tells them apart.
function labelledWaitingOn(upTo, name, n) {
  try {
    const added = upTo(`repos/${name}/issues/${n}/timeline`, MAX_EVENTS).items
      .filter((e) => e && e.event === "labeled" && e.label && e.label.name === WAITING_LABEL)
      .map((e) => readIsoTime(e.created_at)).filter(Boolean).sort();
    return added.length ? added[added.length - 1] : null;
  } catch { return null; }
}

// Each issue `gh` lists that is in flight wearing `waiting-on-you`, read in the snapshot's shape (cleanSnapshot), by
// number to the day the label was last added (labelledWaitingOn), one timeline read each.
function waitingSinceOf(issues, upTo, name) {
  const waits = cleanSnapshot({ issues }).issues.filter(inFlightWaitingOnYou);
  return new Map(waits.map((i) => [i.number, labelledWaitingOn(upTo, name, i.number)]));
}

// An issue's parent number from its address, the REST list's `parent_issue_url` (`…/repos/<owner>/<repo>/issues/N`) or
// `gh issue list`'s parent `url` (`…/<owner>/<repo>/issues/N`), when the parent is an issue of this repository; else
// null.
function parentOf(url, name) {
  const m = /\/([^/\s]+\/[^/\s]+)\/issues\/(\d{1,9})$/.exec(typeof url === "string" ? cutAt(url, 500) : "");
  return m && m[1].toLowerCase() === name.toLowerCase() ? Number(m[2]) : null;
}

// A list's numbered thing, and whether `list` ({ items, capped }) lacks number `n`: a list cut at its cap is whole as
// far as the snapshot reads (MAX_ISSUES, MAX_MILESTONES).
const numberOf = (x) => readPositiveInt(x && x.number);
const isLacking = (list, n) => !list.capped && !list.items.some((x) => numberOf(x) === n);

// Throws when either list of issues came back incomplete: `restIssues`, the REST list, short of its cap without an
// issue of `issues`, the GraphQL pages; or the pages short of theirs without an issue the REST list holds, its pull
// requests aside.
function checkIssuesWhole(issues, restIssues) {
  const listed = issues.items.map(numberOf).filter(Boolean);
  const lacked = listed.filter((n) => isLacking(restIssues, n));
  if (lacked.length) {
    throw makeIncompleteError(FAILURE_KIND.incompleteIssues,
      `GitHub's list of issues lacks ${lacked.length} of the ${listed.length} issues gh listed, #${Math.min(...lacked)} first`);
  }
  const held = restIssues.items.filter((x) => x && !x.pull_request).map(numberOf).filter(Boolean);
  const unlisted = held.filter((n) => isLacking(issues, n));
  if (unlisted.length) {
    throw makeIncompleteError(FAILURE_KIND.incompleteIssues,
      `GitHub's pages of issues lack ${unlisted.length} of the ${held.length} issues its list holds, #${Math.min(...unlisted)} first`);
  }
}

// Throws when `milestones`, the REST list of milestones, came back incomplete: short of its cap without a milestone an
// issue names.
function checkMilestonesWhole(issues, milestones) {
  const named = issues.find((i) => i && numberOf(i.milestone) && isLacking(milestones, numberOf(i.milestone)));
  if (named) {
    throw makeIncompleteError(FAILURE_KIND.incompleteMilestones,
      `GitHub's list of milestones lacks milestone ${numberOf(named.milestone)}, which #${numberOf(named)} names`);
  }
}

// the issues `gh issue list` gives in `state` (open, or all), each with `fields` only, by the read's `call`
// (startTrackerRead)
const listIssues = ({ call }, state, fields) =>
  readList(JSON.parse(call(["issue", "list", "--state", state, "--limit", String(MAX_ISSUES), "--json", fields])));

// every milestone, by the read's `upTo` (startTrackerRead): { items, capped }
const readMilestones = ({ upTo, name }) => upTo(`repos/${name}/milestones?state=all`, MAX_MILESTONES);

// each issue of the REST list's `items` by number to its parent (parentOf)
const restParents = (items, name) => new Map(items.map((i) => [i && i.number, parentOf(i && i.parent_issue_url, name)]));

// The tracker as a read returns it, before any cleaning: `issues`, each with its parent from `parents` (by number) and
// its `waitingSince` (waitingSinceOf), and the milestones' items.
function shapeTracker(read, { issues, parents, milestones }) {
  const since = waitingSinceOf(issues, read.upTo, read.name);
  const shaped = issues.map((i) => ({ ...i, parent: parents.get(i && i.number) || null, waitingSince: since.get(i && i.number) || null }));
  return { fetched: read.fetched, repo: read.name, url: read.url, issues: shaped, milestones };
}

// the tracker as `gh` returns it, before any cleaning, each issue with its parent and its `waitingSince`; each call is
// given what is left of the read's time, which each try of a page lengthens by PAGE_ALLOWANCE; a page failing as a second
// read may clear (isClearedByReadingAgain) is read once more
function fetchTracker(root, until, run) {
  const read = startTrackerRead(root, { until, allowance: PAGE_ALLOWANCE, isClearedByReadingAgain }, run);
  const issues = read.issuePages(MAX_ISSUES);
  // the pages give no parent; the REST list does, its pull requests counted against the cap too
  const restIssues = read.upTo(`repos/${read.name}/issues?state=all`, MAX_ISSUES);
  const milestones = readMilestones(read);
  checkIssuesWhole(issues, restIssues);
  checkMilestonesWhole(issues.items, milestones);
  return shapeTracker(read, { issues: issues.items, parents: restParents(restIssues.items, read.name), milestones: milestones.items });
}

// The tracker as the session line counts it, before any cleaning: every issue with no body and no comment, the open
// ones with their bodies and their parents from `gh issue list`'s own `parent`, each with its `waitingSince`; the
// milestones. Each call is given what is left of the read's time. No comment is read, and no closed issue's parent:
// the line reads a closed issue's "specced in" comment and its parent only to keep it out of the slices, and a closed
// slice too many never stops a milestone being ready to close; but a milestone whose only issues are closed tickets
// reads as ready.
function fetchTrackerForCounts(root, until, run) {
  const read = startTrackerRead(root, { until }, run);
  const open = listIssues(read, "open", "number,body,parent");
  const bodies = new Map(open.map((i) => [i && i.number, i && i.body]));
  const parents = new Map(open.map((i) => [i && i.number, parentOf(i && i.parent && i.parent.url, read.name)]));
  const issues = listIssues(read, "all", "number,title,state,stateReason,labels,milestone,url,createdAt,closedAt")
    .map((i) => ({ ...i, body: bodies.get(i && i.number) || "" }));
  const milestones = readMilestones(read);
  checkMilestonesWhole(issues, milestones);
  return shapeTracker(read, { issues, parents, milestones: milestones.items });
}

// The tracker read live within `floor` milliseconds plus PAGE_ALLOWANCE for each try of a page, and written whole to the
// tree's own snapshot, unless a newer read is on disk; offline, or when `gh` fails, the tree's snapshot
// (readTreeSnapshot). Never throws: { snap, live, error, failure, fromMainCheckout }, where error is `gh`'s own first
// line, failure its kind (classifyFailure), both null with no failure, and fromMainCheckout says the snapshot read is the
// main checkout's. `run(args, root, left)` makes one gh call and returns what it printed.
export function readTracker(root, offline, { floor = GH_TIMEOUT, run = gh } = {}) {
  if (offline) return { ...readTreeSnapshot(root), live: false, error: null, failure: null };
  try {
    const snap = cleanAndStamp(root, fetchTracker(root, Date.now() + floor, run));
    writeSnapshotUnlessNewerOnDisk(root, snap);
    return liveResult(snap);
  } catch (e) { return failedResult(root, e); }
}

// The tracker read live for the session line's counts within `budget` milliseconds (fetchTrackerForCounts): not
// whole, it writes no snapshot. When `gh` fails, the tree's snapshot. Never throws: readTracker's shape.
export function readTrackerForCounts(root, budget, run = gh) {
  try {
    return liveResult(cleanAndStamp(root, fetchTrackerForCounts(root, Date.now() + budget, run)));
  } catch (e) { return failedResult(root, e); }
}

// a read's tracker `raw` cleaned, its first-seen days from the tree's snapshot (stampSeen)
const cleanAndStamp = (root, raw) => stampSeen(cleanSnapshot(raw), readTreeSnapshot(root).snap);

// a live read's result, readTracker's shape
const liveResult = (snap) => ({ snap, live: true, error: null, failure: null, fromMainCheckout: false });

// a failed read's result, readTracker's shape: the tree's snapshot, `gh`'s first line and the failure's kind
const failedResult = (root, e) => ({ ...readTreeSnapshot(root), live: false, error: ghError(e), failure: classifyFailure(e) });

// the issue a REST path names (`issues/<N>/…`), or null
const findPathIssueOrNull = (path) => {
  const matched = /^issues\/(\d{1,9})\//.exec(path);
  return matched ? Number(matched[1]) : null;
};

// A read of the repository's REST lists within `budget` milliseconds, for a command needing what the snapshot leaves
// out (an issue's timeline): `list(path, cap, isEnough)`, startTrackerRead's `upTo` on `repos/<repository>/<path>`.
// When `gh` fails, throws an Error carrying `gh`'s own first line, its `kind` (classifyFailure) and `issue`, { number,
// repository }, the issue a path read names, else null.
export function openTrackerRead(root, budget, run = gh) {
  const wrapFailure = (e, issue = null) =>
    Object.assign(new Error(ghError(e)), { kind: classifyFailure(e, { namesIssue: issue !== null }), issue });
  let read;
  try { read = startTrackerRead(root, { until: Date.now() + budget }, run); } catch (e) { throw wrapFailure(e); }
  const list = (path, cap, isEnough) => {
    try { return read.upTo(`repos/${read.name}/${path}`, cap, isEnough); } catch (e) {
      const number = findPathIssueOrNull(path);
      throw wrapFailure(e, number === null ? null : { number, repository: read.name });
    }
  };
  return { list };
}

// a milestone's title while another takes its own: unique by its number, and opening on no version
const temporaryTitle = (number, title) => `renumbering #${number}: ${title}`;

// Renames each milestone of `renames` ({ number, from, to }, its title now and the one it takes) whose title changes,
// through `run`, the title passed as one argument. Where the title taken is one another milestone of `renames` still
// holds, that one passes through a temporary title first. Never throws: the steps sent, { number, from, to, error },
// where error is `gh`'s own first line or null; a step refused does not stop the others.
export function renameMilestones(root, renames, run = gh) {
  const changed = renames.filter((r) => r.to !== r.from);
  const held = new Map(changed.map((r) => [r.number, r.from])); // each changed milestone's title as the steps leave it
  const steps = [];
  const send = (number, to) => {
    const from = held.get(number);
    let error = null;
    try {
      run(["api", "--method", "PATCH", `repos/{owner}/{repo}/milestones/${number}`, "--raw-field", `title=${to}`], root, GH_TIMEOUT);
      held.set(number, to);
    } catch (e) { error = ghError(e); }
    steps.push({ number, from, to, error });
  };
  for (const r of changed) {
    const holder = [...held].find(([n, title]) => n !== r.number && title === r.to);
    if (holder) send(holder[0], temporaryTitle(holder[0], holder[1]));
    send(r.number, r.to);
  }
  return steps;
}
