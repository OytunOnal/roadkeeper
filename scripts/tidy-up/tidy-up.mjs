// @level main
// Roadkeeper — the tidy-up module's entry: a run record read and checked against its format (lib/run-record.mjs), the
// earlier runs' records beside it read for "skipped again" (lib/run-summary.mjs), and the run's page drawn
// (run-page/run-page.mjs) in The Road's colours; the plan reading at the run's start, and its tokens and the plan reading at
// its end, written into the record; the architecture cards file checked against its format
// (lib/architecture-cards.mjs); and the newest finished run's page not yet named, for the nudge. Reads the given record
// only inside the project root, a plain file with no link on the way, under RECORD_CAP, and the given cards file so,
// under CARDS_CAP; the earlier
// records only from RUNS_FOLDER, a plain folder there, each a plain `.json` file under RECORD_CAP, at most EARLIER_CAP of
// them; the pages' names, the record beside each page the nudge may name, and the named-page file, a plain file under
// NAMED_CAP, only there; and the plugin's design token file, through The Road's entry. For the run's cost, reads the
// status line's input in Claude Code's config folder (lib/plan-reading.mjs) and the run's transcripts through the
// transcripts module (lib/run-tokens.mjs), both read-only. Writes only the page, RUNS_FOLDER/<the run's name,
// YYYY-MM-DD-HHMM>.html, RUNS_FOLDER/NAMED_FILE, and the given record's cost, only when the record is a `.json` file
// directly in RUNS_FOLDER.

import { readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { insideRoot, isPlainDir, readGivenFile, readPlainFile, replaceFile } from "../_files.mjs";
import { controlsReplaced, nounFor, plural } from "../_text.mjs";
import { readPluginTokens } from "../road/road.mjs";
import { readPlanFromStatusLine } from "./lib/plan-reading.mjs";
import { drawRunPage, sayTokenCount } from "./run-page/run-page.mjs";
import { countRunTokens } from "./lib/run-tokens.mjs";
import { MAX_TRANSCRIPTS } from "../transcripts/transcripts.mjs";
import { nameRun, readLocalTime, readRunRecord } from "./lib/run-record.mjs";
import { readArchitectureCards } from "./lib/architecture-cards.mjs";
import { findSkippedAgain } from "./lib/run-summary.mjs";

// the run record's format, the contract between the session running tidy-up and the page command: --help prints it
export { RECORD_FORMAT } from "./lib/run-record.mjs";
// the architecture cards' format, the contract between the architecture reader and tidy-up: --help prints it
export { CARDS_FORMAT } from "./lib/architecture-cards.mjs";

export const LABEL = "tidy-up-page"; // the first word of every line the command says
const RUNS_FOLDER = [".run", "tidy-up"]; // under the root: the run records the session keeps and the pages, run output git ignores
const RECORD_CAP = 8 * 1024 * 1024; // bytes of a record: run-record.mjs's 2,000 items with long reasons and diffs, with room
const CARDS_CAP = 2 * 1024 * 1024; // bytes of a cards file: 200 cards of two full paragraphs, escaped, with room
const EARLIER_CAP = 400; // earlier records read, the newest by name: a run a day for more than a year
const NAMED_FILE = "named-page.txt"; // in RUNS_FOLDER: the run's name of the newest page the nudge has named
// the named-page file's path from the root, fixed words a hook's line may carry
export const NAMED_PAGE_PATH = [...RUNS_FOLDER, NAMED_FILE].join("/");
const NAMED_CAP = 64; // bytes of the named-page file: one run's name, with room
const PAGE_NAME = /^\d{4}-\d{2}-\d{2}-\d{4}\.html$/; // a run's page: its run's name, YYYY-MM-DD-HHMM, digits only
// the plugin's green, found from this file: the undo steps print it, never a command from the record
const GREEN = fileURLToPath(new URL("../green.mjs", import.meta.url));
// the green's command as the undo steps show it, its path quoted when it holds a space
const GREEN_COMMAND = `node ${GREEN.includes(" ") ? `"${GREEN}"` : GREEN}`;

// The record `given` names, read from `root` when relative, checked: { record, file } or { refused }, the line to say.
function readGivenRecord(root, given) {
  const read = readGivenFile({ root, given }, { noun: "a run record", cap: RECORD_CAP });
  if (read.refused) return read;
  const { record, fault } = readRunRecord(read.text);
  if (fault) return { refused: `fix ${read.shown} to the run record's format (--help prints it): ${fault}` };
  return { record, file: read.file, shown: read.shown };
}

// The record `given` as readGivenRecord reads it, for --usage-start and --usage-end, which write it back: refused
// unless it is a `.json` file directly in RUNS_FOLDER, a plain folder in the project.
function readUsageRecord(root, given) {
  const folder = join(root, ...RUNS_FOLDER);
  const file = resolve(root, given);
  const isInRunsFolder = dirname(file) === resolve(folder) && file.endsWith(".json") && isPlainDir(root, folder) && insideRoot(root, file);
  if (!isInRunsFolder) return { refused: `give --usage-start and --usage-end the run's record, a .json file directly in ${RUNS_FOLDER.join("/")}; they write only there; ${controlsReplaced(given)} is not` };
  return readGivenRecord(root, given);
}

// The record `given` (readGivenRecord's) written back whole, its cost's `fields` over its own.
function writeCost(given, fields) {
  const record = { ...given.record, cost: { ...given.record.cost, ...fields } };
  replaceFile(given.file, `${JSON.stringify(record, null, 2)}\n`);
}

// The plan reading at the run's start written into the record `recordFile` (as writeRunPage takes it) in the project at
// `root`, from the status line's input under the config folder `env` names, each line handed to `say`: the exit code,
// 0 with the reading written, null when none was read and the line saying why, 1 when the record is refused.
export function writeUsageStart({ root, recordFile, env }, say) {
  const given = readUsageRecord(root, recordFile);
  if (given.refused) { say(`${LABEL}: ${given.refused}`); return 1; }
  const plan = readPlanFromStatusLine(env);
  if (plan.notRead) say(`${LABEL}: plan use not read: ${plan.notRead}`);
  writeCost(given, { planStart: plan.reading ?? null });
  say(`${LABEL}: wrote the plan reading at the run's start into ${given.shown}`);
  return 0;
}

// The lines saying what the token count, `counted` as countRunTokens gives it, could not read or left out: one per
// count above 0.
function sayTokenCuts(counted) {
  const cut = counted.cut ?? {};
  const cap = `over the cap of ${MAX_TRANSCRIPTS.toLocaleString("en-US")}`;
  const searched = cut.sessionsUnsearched ? [`${LABEL}: ${plural(cut.sessionsUnsearched, "session transcript")} ${cap} not searched for the run's record`] : [];
  const words = [[cut.linesSkipped, "transcript lines over the lines' cap"], [cut.linesUnparsed, "transcript lines that are no JSON"],
    [cut.unreadable, "transcripts that could not be read"], [cut.links, "links in the transcript folder"],
    [cut.unlisted, "subagents folders that could not be listed"]];
  const leftOut = words.filter(([count]) => count > 0).map(([count, what]) => `${LABEL}: ${count} ${what} left out of the tokens`);
  const agentsLeft = cut.agentsLeft ? [`${LABEL}: ${plural(cut.agentsLeft, "agent transcript")} ${cap} left out of the tokens`] : [];
  const skipped = counted.skipped
    ? [`${LABEL}: ${plural(counted.skipped, "usage field")} that ${nounFor(counted.skipped, "is", "are")} no count left out of the tokens`] : [];
  return [...searched, ...agentsLeft, ...leftOut, ...skipped];
}

// The plan reading at the run's end, from the status line's input under the config folder `env` names: { reading },
// or { notRead }, the words saying why there is none; an input last written before `from`, the run's start, is none.
function readPlanAtEnd(env, from) {
  const plan = readPlanFromStatusLine(env);
  if (plan.notRead) return plan;
  return plan.written < from ? { notRead: "the status line's input was last written before the run's start" } : plan;
}

// The run's tokens and the plan reading at its end written into the record `recordFile` in the project at `root`, the
// config folder read from `env`, each line handed to `say`: the exit code, 0 with them written, each null when it
// was not read and the line saying why; 1 when the record is refused. An end reading from a status line input last
// written before the run's start is none.
export function writeUsageEnd({ root, recordFile, env }, say) {
  const given = readUsageRecord(root, recordFile);
  if (given.refused) { say(`${LABEL}: ${given.refused}`); return 1; }
  const from = readLocalTime(given.record.start);
  const plan = readPlanAtEnd(env, from);
  if (plan.notRead) say(`${LABEL}: plan use not read: ${plan.notRead}`);
  const counted = countRunTokens(root, { recordPath: given.shown, window: { from, to: Date.now() } }, env);
  if (counted.notCounted) say(`${LABEL}: tokens not counted: ${counted.notCounted}`);
  for (const line of sayTokenCuts(counted)) say(line);
  writeCost(given, { tokens: counted.tokens ?? null, planEnd: plan.reading ?? null });
  say(`${LABEL}: wrote the run's tokens, ${sayTokenCount(counted.tokens ?? null)}, and the plan reading at its end into ${given.shown}`);
  return 0;
}

// The architecture cards file `cardsFile` (a path from `root`, or absolute) in the project at `root` checked against the
// cards' format, its one line handed to `say`: the exit code, 0 with the cards counted, 1 when it is refused, the line
// naming the fix.
export function checkCardsFile({ root, cardsFile }, say) {
  const read = readGivenFile({ root, given: cardsFile }, { noun: "a cards file", cap: CARDS_CAP });
  if (read.refused) { say(`${LABEL}: ${read.refused}`); return 1; }
  const { cards, fault } = readArchitectureCards(read.text);
  if (fault) { say(`${LABEL}: fix ${read.shown} to the cards' format (--help prints it): ${fault}`); return 1; }
  say(`${LABEL}: ${read.shown} holds ${plural(cards.length, "card")} in the cards' format`);
  return 0;
}

// The earlier runs' records in `folder` but the one at `file`: { records, leftOut }, `leftOut` the lines naming each
// `.json` file there that is no plain file under the cap or breaks the format.
function readEarlierRecords(folder, file) {
  const names = readdirSync(folder).filter((n) => n.endsWith(".json")).sort().slice(-EARLIER_CAP);
  const records = [], leftOut = [];
  for (const name of names) {
    const path = join(folder, name);
    if (resolve(path) === resolve(file)) continue;
    const text = readPlainFile(path, RECORD_CAP);
    const read = text === null ? { fault: `it is no plain file of at most ${RECORD_CAP / 1024 / 1024} MB` } : readRunRecord(text);
    if (read.record) records.push(read.record);
    else leftOut.push(`fix ${controlsReplaced(name)} to the run record's format (--help prints it), or move it out of ${RUNS_FOLDER.join("/")}; left out of "skipped again": ${read.fault}`);
  }
  return { records, leftOut };
}

// The run's page for the record `recordFile` (a path from `root`, or absolute) in the project at `root`, each line
// handed to `say`: the exit code, 0 with the page written and its path said last, 1 when it stops on a line naming the
// fix, no page drawn.
export function writeRunPage({ root, recordFile }, say) {
  const stop = (line) => { say(`${LABEL}: ${line}`); return 1; };
  const given = readGivenRecord(root, recordFile);
  if (given.refused) return stop(given.refused);
  const folder = join(root, ...RUNS_FOLDER);
  const page = join(folder, `${nameRun(given.record.start)}.html`);
  if (!insideRoot(root, page)) return stop(`make ${RUNS_FOLDER.join("/")} a plain folder inside the project, or remove it; it is a link or outside it`);
  const earlier = isPlainDir(root, folder) ? readEarlierRecords(folder, given.file) : { records: [], leftOut: [] };
  for (const line of earlier.leftOut) say(`${LABEL}: ${line}`);
  const tokens = readPluginTokens();
  if (tokens.css === null) return stop(`reinstall the Roadkeeper plugin: its colours, ${tokens.path}, cannot be read`);
  const firstSkipped = findSkippedAgain(given.record, earlier.records);
  replaceFile(page, drawRunPage(given.record, firstSkipped, { designTokensCss: tokens.css, greenCommand: GREEN_COMMAND }));
  say(page);
  return 0;
}

// The run's name in the named-page file, or null when it holds none.
function readNamedPage(file) {
  const text = readPlainFile(file, NAMED_CAP)?.trim();
  return text && PAGE_NAME.test(`${text}.html`) ? text : null;
}

// Whether the page of the run named `name` in `folder` is a finished run's: the record beside it, `<name>.json`, reads to
// the format, its start is the name, and its ending is not running.
function isFinishedRunPage(folder, name) {
  const text = readPlainFile(join(folder, `${name}.json`), RECORD_CAP);
  const record = text === null ? null : readRunRecord(text).record;
  return Boolean(record) && nameRun(record.start) === name && record.ending !== "running";
}

// The newest page of a finished run in the project at `root` not yet named, marked named in RUNS_FOLDER/NAMED_FILE: its
// path from the root, `.run/tidy-up/<the run's name>.html`, made of fixed words and digits only; null when every such
// page is named, or RUNS_FOLDER is no plain folder in the project. Of the pages newer than the last named, the newest
// EARLIER_CAP are read. A failed write is thrown, the page left unnamed.
export function markNewestPageNamed(root) {
  const folder = join(root, ...RUNS_FOLDER);
  if (!isPlainDir(root, folder)) return null;
  const named = join(folder, NAMED_FILE);
  const last = readNamedPage(named);
  const names = readdirSync(folder).filter((n) => PAGE_NAME.test(n)).map((n) => n.slice(0, -".html".length))
    .filter((n) => last === null || n > last).sort().slice(-EARLIER_CAP);
  const newest = names.reverse().find((n) => isFinishedRunPage(folder, n));
  if (!newest || !insideRoot(root, named)) return null;
  replaceFile(named, `${newest}\n`);
  return `${RUNS_FOLDER.join("/")}/${newest}.html`;
}
