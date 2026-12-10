// @level domain
// Roadkeeper — the tidy-up run record, the contract between the session running `tidy-up` and the page command: its
// format's one home, the fields, kinds and caps below, which the command's --help prints (RECORD_FORMAT), and a
// record's text checked against it. The session writes it, so every field is held to its shape and cap before it is
// kept; the first field breaking the format is refused, with what it must be.

import { hasFields, isPlainObject, isText, PATH_CAP } from "../../_shape.mjs";
import { isCalendarDate } from "../../_text.mjs";

export const ENDINGS = ["running", "empty", "stopped"]; // how a run ended, or that it still runs
const RETIRED_ENDING = "cap"; // an ending older records may carry, refused with its fix
export const STATES = ["landed", "red", "cut off", "waiting", "building"]; // a fixed item's state
// where an item's findings come from: the run's sources and its end reviews
export const SOURCES = ["architecture", "test sweep", "structure", "lint", "review", "security review"];
export const QUESTION_KINDS = ["prompt", "refusal"]; // what stopped a call: auto mode asked, or refused it
// a record's fields, all, once
const RECORD_FIELDS = ["start", "end", "ending", "earlier", "from", "defaultBranch", "read", "items", "questions", "cost"];
const ITEM_FIELDS = ["number", "file", "title", "findings", "outcome"]; // every item's, then its outcome's or state's
// the fields an item's outcome or state adds; `choices` may come on any fixed item
const ADDED_FIELDS = new Map([["skipped", ["reason"]], ["landed", ["commit", "at", "diff"]], ["red", ["branch", "red"]],
  ["cut off", ["branch"]], ["waiting", []], ["building", []]]);
const COST_FIELDS = ["tokens", "builders", "greens", "reviews", "planStart", "planEnd"]; // the cost's fields, all, once
const WEEKLY_WINDOW_KEY = "seven_day"; // a plan reading's one limit window, the weekly one, as the status line's input names it
const WINDOW_FIELDS = ["used_percentage", "resets_at"]; // a limit window's fields, as the status line's input names them
const QUESTION_FIELDS = ["kind", "from", "until", "call"]; // a question's fields, all, once
// items in one record, a bound on the record, not the run: a close's every card and finding, about 80 in the first
// trial, 25 times over; a list past it ends the run stopped
const MAX_ITEMS = 2000;
const MAX_FINDINGS = 50; // findings on one item: every finding on one file, with room
const MAX_LINES = 200; // lines of a landing's before and after, and choices on one item
const MAX_QUESTIONS = 100; // questions in one run: one every five minutes of eight hours
const MAX_READ = 10; // sources a run names as read
const SHORT_CAP = 300; // characters of a title, a finding's name, a source read, a diff's line
const TEXT_CAP = 2000; // characters of a reason, a red line, a choice, a call
const TIME = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/; // a local time, to the minute
const COMMIT = /^[0-9a-f]{7,40}$/; // a commit's hash, short or whole
const MAX_MERGES = 2; // merges one landed item holds: its own, and its fix's after a batch's red
// a branch name a shown `git branch -D` may carry: no option, space or shell character
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;

// What a field holding a branch, `field`, must be when BRANCH refuses it.
const sayBranchFault = (field) => `its ${field} must be a branch name: letters, digits and . _ / -, not starting with one of them`;

// the record's format, for --help: the contract the session writes to
export const RECORD_FORMAT = `The run record: one JSON object, written by the session after each item.
  start      the run's start, "YYYY-MM-DD HH:MM", local time; the run, its record and its page are named by it,
             YYYY-MM-DD-HHMM (.run/tidy-up/2026-12-09-2214.json)
  end        when it ended, the same form; null while it runs
  ending     ${ENDINGS.join(" | ")}: still running, its list empty, or stopped by you
  earlier    the start of the run before this one, the same form, whatever it landed; null on a first run
  from       where its review started: {"run": "<the last run's start>", "commit": "<that run's landing>"},
             else {"release": "<the last release's tag>"} on a first run
  defaultBranch  the project's default branch, which a red or cut-off item starts over from
  read       the sources it read, as the page names them: up to ${MAX_READ} texts, at least 1 once the run has ended
  items      up to ${MAX_ITEMS} items, each:
    number   its number in the run, from 1, each once
    file     the file its findings touch, from the project's root
    title    what the change does
    findings 1 to ${MAX_FINDINGS} findings it came from, each {"source": ${SOURCES.join(" | ")}, "name": optional text}
    outcome  fixed | skipped
    reason   skipped: why the rule left it
    state    fixed: ${STATES.join(" | ")} (building only while the run runs)
    commit   landed: its merge's hash, or a list of 1 to ${MAX_MERGES} hashes in landing order: its merge, then its fix's merge
    at       landed: when it landed; diff: its before and after, lines starting - or +
    branch   red and cut off: the branch it is kept on; red: the line that went red
    choices  fixed, optional: its builder's choices, each a text
  questions  each call auto mode stopped: {"kind": ${QUESTION_KINDS.join(" | ")}, "from": time, "until": time, null while
             it waits, "call": the call}
  cost       {"tokens": a count or null, "builders": count, "greens": the greens run, each counted, "reviews": count,
             "planStart": a plan reading or null, "planEnd": a plan reading or null}; tokens, planStart and planEnd are
             written by --usage-start and --usage-end
  a plan reading  {"${WEEKLY_WINDOW_KEY}": {"used_percentage": 0 to 100, "resets_at": Unix seconds}}, the weekly limit as
             Claude Code's status line reported it`;

const isCount = (v) => Number.isSafeInteger(v) && v >= 0;
const isTime = (v) => typeof v === "string" && TIME.test(v) && isCalendarDate(TIME.exec(v)[1]);
const isCommitHash = (v) => typeof v === "string" && COMMIT.test(v);
const isTexts = (v, cap, most) => Array.isArray(v) && v.length <= most && v.every((t) => isText(t, cap));

// A record's time, YYYY-MM-DD HH:MM, as its numbers: [year, month from 0, day, hours, minutes].
function parseTime(time) {
  const [, date, hours, minutes] = TIME.exec(time);
  const [year, month, day] = date.split("-").map(Number);
  return [year, month - 1, day, Number(hours), Number(minutes)];
}

// A time's minutes from the epoch, read as given: the record's times share one clock, so their differences hold.
export const countMinutes = (time) => Date.UTC(...parseTime(time)) / 60000;

// A time read in the local time zone, as the session wrote it, in milliseconds from the epoch.
export const readLocalTime = (time) => new Date(...parseTime(time)).getTime();

// A run's name, from its start: YYYY-MM-DD-HHMM, so two runs started on one date keep their own record and page.
export const nameRun = (start) => start.replace(" ", "-").replace(":", "");

// What the record's run fields break: the words saying what it must be, or null.
function findRunFault(record) {
  if (!hasFields(record, RECORD_FIELDS)) return `its fields must be ${RECORD_FIELDS.join(", ")}, each once`;
  if (!isTime(record.start)) return "its start must be a time, YYYY-MM-DD HH:MM";
  if (!ENDINGS.includes(record.ending)) {
    const fix = record.ending === RETIRED_ENDING ? "; a run has no cap: write stopped" : "";
    return `its ending must be one of ${ENDINGS.join(", ")}${fix}`;
  }
  const isRunning = record.ending === "running";
  if (isRunning && record.end !== null) return "its end must be null while it runs";
  if (!isRunning && !isTime(record.end)) return "its end must be a time, YYYY-MM-DD HH:MM, once it has ended";
  if (!isRunning && countMinutes(record.end) < countMinutes(record.start)) return "its end must not come before its start";
  const isEarlier = record.earlier === null || isTime(record.earlier) && countMinutes(record.earlier) < countMinutes(record.start);
  if (!isEarlier) return "its earlier must be the start of the run before it, YYYY-MM-DD HH:MM, or null on a first run";
  if (!BRANCH.test(record.defaultBranch)) return sayBranchFault("defaultBranch");
  return findFromFault(record.from) ?? findReadAndCostFault(record);
}

// What the review's starting point breaks, or null.
function findFromFault(from) {
  const isRun = hasFields(from, ["run", "commit"]) && isTime(from.run) && isCommitHash(from.commit);
  const isRelease = hasFields(from, ["release"]) && isText(from.release, SHORT_CAP);
  return isRun || isRelease ? null : 'its from must be {"run": the last run\'s start, YYYY-MM-DD HH:MM, "commit": hash} or {"release": tag}';
}

// What the record's read sources and cost break, or null: a run still running may have read none yet.
function findReadAndCostFault(record) {
  const isRead = isTexts(record.read, SHORT_CAP, MAX_READ) && (record.read.length > 0 || record.ending === "running");
  if (!isRead) return `its read must be up to ${MAX_READ} texts of at most ${SHORT_CAP} characters, at least 1 once the run has ended`;
  const isCost = hasFields(record.cost, COST_FIELDS) && (record.cost.tokens === null || isCount(record.cost.tokens));
  if (!isCost || ![record.cost.builders, record.cost.greens, record.cost.reviews].every(isCount)) return "its cost must be tokens (a count or null), builders, greens and reviews, each a count, planStart and planEnd";
  const { planStart, planEnd } = record.cost;
  const isReadingRight = [planStart, planEnd].every((reading) => reading === null || isPlanReading(reading));
  return isReadingRight ? null : "its cost's planStart and planEnd must each be a plan reading (--help says its form) or null";
}

// Whether `window` is a limit window as the status line reports it: a share from 0 to 100, and a reset time.
function isLimitWindow(window) {
  if (!hasFields(window, WINDOW_FIELDS)) return false;
  const { used_percentage: share, resets_at: reset } = window;
  const isShare = Number.isFinite(share) && share >= 0 && share <= 100;
  return isShare && Number.isFinite(reset) && reset > 0;
}

// Whether `reading` is a plan reading: exactly the weekly limit window, in its shape.
const isPlanReading = (reading) => hasFields(reading, [WEEKLY_WINDOW_KEY]) && isLimitWindow(reading[WEEKLY_WINDOW_KEY]);

// A plan reading's weekly limit window: { used_percentage, resets_at }.
export const readWeeklyWindow = (reading) => reading[WEEKLY_WINDOW_KEY];

// The plan reading in the status line input's `rateLimits`: its weekly limit window, its share and reset time, every
// other field and window left out; null when it holds no such window.
export function readPlanReading(rateLimits) {
  const window = isPlainObject(rateLimits) ? rateLimits[WEEKLY_WINDOW_KEY] : null;
  const reading = isPlainObject(window) ? { [WEEKLY_WINDOW_KEY]: { used_percentage: window.used_percentage, resets_at: window.resets_at } } : null;
  return isPlanReading(reading) ? reading : null;
}

// What a finding breaks, or null.
function findFindingFault(finding) {
  if (!hasFields(finding, ["source"], ["name"])) return "each finding must be a source and, optional, a name";
  if (!SOURCES.includes(finding.source)) return `each finding's source must be one of ${SOURCES.join(", ")}`;
  return finding.name === undefined || isText(finding.name, SHORT_CAP) ? null : `each finding's name must be text of at most ${SHORT_CAP} characters`;
}

// What an item's own fields, the ones every item has, break, or null.
function findItemBaseFault(item) {
  if (!Number.isSafeInteger(item.number) || item.number < 1) return "its number must be a whole number from 1";
  if (!isText(item.file, PATH_CAP)) return `its file must be a path from the root, at most ${PATH_CAP} characters`;
  if (!isText(item.title, SHORT_CAP)) return `its title must be text of at most ${SHORT_CAP} characters`;
  const hasFindings = Array.isArray(item.findings) && item.findings.length > 0 && item.findings.length <= MAX_FINDINGS;
  if (!hasFindings) return `its findings must be 1 to ${MAX_FINDINGS} findings`;
  return item.findings.map(findFindingFault).find(Boolean) ?? null;
}

// A landed item's merges in landing order: its own, then its fix's when it has one.
export const listMerges = (item) => (Array.isArray(item.commit) ? item.commit : [item.commit]);

// Whether a landed item's commit is one hash, or a list of one to MAX_MERGES hashes.
function isLandedCommit(commit) {
  const isList = Array.isArray(commit) && commit.length > 0 && commit.length <= MAX_MERGES;
  return isList ? commit.every(isCommitHash) : isCommitHash(commit);
}

// What a landed item's fields break, or null.
function findLandedFault(item) {
  if (!isLandedCommit(item.commit)) return `its commit must be its merge's hash, 7 to 40 hex digits, or a list of 1 to ${MAX_MERGES} hashes: its merge, then its fix's merge`;
  if (!isTime(item.at)) return "its at must be a time, YYYY-MM-DD HH:MM";
  const isDiff = isTexts(item.diff, SHORT_CAP, MAX_LINES) && item.diff.every((l) => l.startsWith("-") || l.startsWith("+"));
  return isDiff ? null : `its diff must be at most ${MAX_LINES} lines, each starting - or +, at most ${SHORT_CAP} characters`;
}

// What a fixed item's state fields break, or null.
function findStateFault(item) {
  if (item.choices !== undefined && !isTexts(item.choices, TEXT_CAP, MAX_LINES)) return `its choices must be at most ${MAX_LINES} texts`;
  if (item.state === "landed") return findLandedFault(item);
  const hasBranch = item.state === "red" || item.state === "cut off";
  if (hasBranch && !BRANCH.test(item.branch)) return sayBranchFault("branch");
  if (item.state === "red" && !isText(item.red, TEXT_CAP)) return `its red must be the line that went red, at most ${TEXT_CAP} characters`;
  return null;
}

// What an item breaks, or null.
function findItemFault(item) {
  if (!isPlainObject(item)) return "it must be an object";
  if (item.outcome !== "fixed" && item.outcome !== "skipped") return "its outcome must be fixed or skipped";
  const isSkipped = item.outcome === "skipped";
  if (!isSkipped && !STATES.includes(item.state)) return `a fixed item's state must be one of ${STATES.join(", ")}`;
  const own = isSkipped ? [...ITEM_FIELDS, ...ADDED_FIELDS.get("skipped")] : [...ITEM_FIELDS, "state", ...ADDED_FIELDS.get(item.state)];
  if (!hasFields(item, own, isSkipped ? [] : ["choices"])) return `its fields must be ${own.join(", ")}${isSkipped ? "" : ", and optional choices"}`;
  const fault = findItemBaseFault(item);
  if (fault) return fault;
  if (isSkipped) return isText(item.reason, TEXT_CAP) ? null : `its reason must be text of at most ${TEXT_CAP} characters`;
  return findStateFault(item);
}

// What a question breaks, given whether the run still runs, or null.
function findQuestionFault(question, isRunning) {
  if (!hasFields(question, QUESTION_FIELDS)) return `its fields must be ${QUESTION_FIELDS.join(", ")}, each once`;
  if (!QUESTION_KINDS.includes(question.kind)) return `its kind must be ${QUESTION_KINDS.join(" or ")}`;
  if (!isTime(question.from)) return "its from must be a time, YYYY-MM-DD HH:MM";
  const isWaiting = question.until === null && isRunning;
  if (!isWaiting && !isTime(question.until)) return "its until must be a time, or null while the run waits on it";
  if (!isWaiting && countMinutes(question.until) < countMinutes(question.from)) return "its until must not come before its from";
  return isText(question.call, TEXT_CAP) ? null : `its call must be text of at most ${TEXT_CAP} characters`;
}

// What the items break as a list: { at, what } for the item at fault (from 1), or null.
function findItemsFault(record) {
  if (!Array.isArray(record.items) || record.items.length > MAX_ITEMS) return { at: null, what: `its items must be a list of at most ${MAX_ITEMS}` };
  for (const [k, item] of record.items.entries()) {
    const what = findItemFault(item);
    if (what) return { at: k + 1, what };
  }
  const numbers = new Set(record.items.map((i) => i.number));
  if (numbers.size < record.items.length) return { at: null, what: "its items' numbers must each come once" };
  const isBuildingRight = record.ending === "running" || !record.items.some((i) => i.state === "building");
  return isBuildingRight ? null : { at: null, what: "an item may be building only while the run runs" };
}

// What the questions break: the words, the question's place named, or null.
function findQuestionsFault(record) {
  if (!Array.isArray(record.questions) || record.questions.length > MAX_QUESTIONS) return `its questions must be a list of at most ${MAX_QUESTIONS}`;
  for (const [k, question] of record.questions.entries()) {
    const what = findQuestionFault(question, record.ending === "running");
    if (what) return `question ${k + 1}: ${what}`;
  }
  return null;
}

// A run record's text read against the format: { record }, the object as written; or { fault }, the words saying what
// the first field at fault must be, an item's place named.
export function readRunRecord(text) {
  let record;
  try { record = JSON.parse(text); } catch { return { fault: "it is not JSON" }; }
  const fault = findRunFault(record);
  if (fault) return { fault };
  const items = findItemsFault(record);
  if (items) return { fault: items.at === null ? items.what : `item ${items.at}: ${items.what}` };
  const questions = findQuestionsFault(record);
  return questions ? { fault: questions } : { record };
}
