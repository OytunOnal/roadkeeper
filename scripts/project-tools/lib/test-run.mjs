// @level infrastructure
// Roadkeeper — a project's tests run by name in one tree: `beforeTests`' steps first (steps-run.mjs), then `runTests` over
// the test files, as many to a run as the commands file's `filesPerRun`, the runs side by side, each bounded by its
// files (command-run.mjs, testRunLimit), each run's cases read by
// the adapter, a crashed file's then made unknown (case-outcomes.mjs); a crashed run's other files each run again alone,
// to find a crash the run did not write. A run that ended in failure though every case it read passed crashed each of
// its files by that end, said with its last lines. `{files}`, an argument of its own, becomes the run's files, each its own
// argument; `{out}`, anywhere in an argument, a results file in the caller's folder. A run no case is read from is
// said, with why and its last lines. The green's `{tests}` step runs every test file of the worktree so, in place, and
// says only the failed cases, a total line and its slowest test files with their seconds: a run of one file's own, else
// its cases' times summed from the results; the green's doc tests run the same way, alone. The test sweep runs one
// test file at a time, whole by `runTests` or by `runCases` with only the cases it keeps: there an argument holding
// `{case}` is repeated once per kept case, `{case}` its id; each such run says whether its file stopped early or its
// run crashed, read before its cases are kept to the file's.

import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { pathFrom } from "../../_files.mjs";
import { SLOWEST_MAX, TESTS_LABEL } from "../../_slowest-lines.mjs";
import { plural, shownName } from "../../_text.mjs";
import { adapterOf } from "../adapters/adapters.mjs";
import { crashedFiles, markStopped, unknownMarked } from "./case-outcomes.mjs";
import { commandEnv, runCommandWithin, testRunLimit } from "./command-run.mjs";
import { findEarlyStops, addExitWatch } from "../early-stops/early-stops.mjs";
import { COMMANDS_FILE, missingFieldLine } from "./commands-fields.mjs";
import { readCommands } from "./commands-file.mjs";
import { workingFile, workingFiles } from "./commit-tree.mjs";
import { tailLines } from "./tail-lines.mjs";
import { firstRedStep } from "./steps-run.mjs";
import { NOT_IN_REPOSITORY, worktreeInstall, worktreeRoot } from "./worktree.mjs";

const FILES = "{files}"; // runTests' argument the test files take the place of
const OUT = "{out}";     // runTests' text a results file's path takes the place of
const CASE = "{case}";   // runCases' text a kept case's id takes the place of, its argument repeated for each
const WORKERS = availableParallelism(); // runs side by side: one per processor
const WILDCARD = /[*?[{]/; // a pattern part holding one names no fixed folder
const INSTALLED = new Set(["node_modules", "site-packages", "dist-packages"]); // a folder of installed packages: no project code
const NOT_FAILED = new Set(["PASS", "SKIP"]); // the outcomes the `{tests}` step does not list: a skipped case is no failure

// The test files' patterns of a project's `commands` (the commands file's, read): its `tests`, else its stack adapter's.
const listTestPatterns =(commands) => (commands.tests ? [commands.tests] : adapterOf(commands.stack).tests);

// Whether a path, from the root, is one of a project's test files: `makeTestFileMatcher(commands, matches)(path)`, `matches`
// reading it against each of its test files' patterns (listTestPatterns).
export function makeTestFileMatcher(commands, matches) {
  const patterns = listTestPatterns(commands);
  return (path) => patterns.some((pattern) => matches(pattern, path));
}

// The project's tests at the worktree holding `dir`, ready to run by name, its install linked in when it is a linked
// worktree with none (worktree.mjs): { root, installFrom, said, commands, adapter, patternsLine, isTest, isRunList,
// words }, `installFrom` the checkout whose install a tree laid out for it links (null: none), `said` the line saying
// why none is linked or null, `patternsLine` the test files' patterns (listTestPatterns) as a line says them, `isTest(path)`
// whether `matches` reads the path as matching one of them, `isRunList(path)` whether one of the commands file's
// `runLists` patterns names it (null when it declares none), `words` the lines the runs say, as the entry hands them
// in: { counted, listedByFile, differenceLines }, the cases' (case-outcome-lines.mjs), { passLine, failLines }, the
// steps' (step-lines.mjs), { totalLine, slowestLines }, the `{tests}` step's (test-run-lines.mjs); or { refused }, the
// line saying why not.
export function setUpTests({ dir, matches, words }) {
  const root = worktreeRoot(dir);
  if (!root) return { refused: NOT_IN_REPOSITORY };
  const { commands, refused } = readCommands(root);
  if (refused) return { refused };
  if (!commands.runTests) return { refused: missingFieldLine("runTests") };
  if (!commands.runTests.includes(FILES)) return { refused: `add a \`${FILES}\` argument to \`runTests\` in ${COMMANDS_FILE}: \`runTests\` has none` };
  const adapter = adapterOf(commands.stack);
  const { from, said } = worktreeInstall(root, commands.install);
  const [patternsLine, isTest] = [listTestPatterns(commands).join(" or "), makeTestFileMatcher(commands, matches)];
  const runLists = commands.runLists ?? [];
  const isRunList = runLists.length ? (path) => runLists.some((pattern) => matches(pattern, path)) : null;
  return { root, installFrom: from, said: said ?? null, commands, adapter, patternsLine, isTest, isRunList, words };
}

// The named files `named`, by their paths from the root, split by the test files' pattern of `setup` (setUpTests's):
// { tests, notTests, fault }, `fault` the fault's lines, its step first, each starting with `label`, when no named file
// is a test file; else null. Each name and the pattern as a line shows them (shownName).
export function splitNamedFiles(setup, named, label) {
  const tests = named.filter(setup.isTest);
  const notTests = named.filter((f) => !setup.isTest(f));
  const fault = tests.length ? null : [
    `${label}: name a test file beside them, one matching ${shownName(setup.patternsLine)}; no suite ran`,
    `${label}: not test files: ${notTests.map(shownName).join(", ")}`];
  return { tests, notTests, fault };
}

// The run lists of the worktree `setup` holds (setUpTests's): the files of its root `isRunList` names; none listed when
// the commands file declares none.
export const listWorktreeRunLists = ({ root, isRunList }) => (isRunList ? workingFiles(root).filter(isRunList) : []);

const expandArguments = (argv, files, out) => argv.flatMap((a) => (a === FILES ? files : [a.replaceAll(OUT, out)]));

// The files in groups of `size` at most, in their order.
function splitIntoGroups(files, size) {
  const all = [];
  for (let k = 0; k < files.length; k += size) all.push(files.slice(k, k + size));
  return all;
}

// A pool every caller of it shares: `pool(tasks)` runs each task, WORKERS at a time across all the tasks any caller has
// handed it, in the order they were handed in; a promise of their results, in the tasks' order.
export function makeSharedPool() {
  let freeSlots = WORKERS;
  const waiting = [];
  const takeSlot = () => (freeSlots > 0 ? (freeSlots--, Promise.resolve()) : new Promise((resolve) => waiting.push(resolve)));
  const release = () => { const next = waiting.shift(); if (next) next(); else freeSlots++; };
  return (tasks) => Promise.all(tasks.map(async (task) => {
    await takeSlot();
    try { return await task(); } finally { release(); }
  }));
}

// Each task run, WORKERS at a time: a promise of their results, in the tasks' order.
export const runInPool = (tasks) => makeSharedPool()(tasks);

// The path of the exit watch's record file of a run whose results file is at `out`.
const nameExitRecordPath = (out) => `${out}-exits`;

// One run of runTests over these files, its results file at `out`, the exit watch's record beside it
// (early-stops.mjs): a promise of { ran, cases }. `run`: { tree, commands, adapter, env }.
async function runCases(run, files, out) {
  const { tree, commands, adapter } = run;
  const env = addExitWatch(run.env, nameExitRecordPath(out));
  const ran = await runCommandWithin(expandArguments(commands.runTests, files, out), { cwd: tree, env, timeout: testRunLimit(files.length) });
  return { ran, cases: adapter.cases({ root: tree, files, output: ran.tail, results: out }) };
}

// The crashed files of a run over the group, `crashOf` (crashedFiles'), with those found alone: when the run crashed,
// each other file it read a case from runs again alone, and is crashed by its own crash when that run crashes, since
// Vitest, given two crashing files, may write only one's crash. A promise of the map.
async function findCrashesAlone(run, cases, crashOf) {
  const found = new Map(crashOf);
  if (!crashOf.size) return found;
  const others = run.group.filter((f) => !crashOf.has(f) && cases.some((c) => c.file === f));
  for (const [k, file] of others.entries()) {
    const alone = await runCases(run, [file], `${run.out}-alone-${k + 1}`);
    const own = crashedFiles(alone.cases, [file]).get(file);
    if (own !== undefined) found.set(file, own);
  }
  return found;
}

// The words saying a run ended in failure (`ran.why`: its exit, signal or time limit) though every case it read passed.
const sayEndedThoughPassed = (ran) => `ended (${ran.why}) though every case it read passed`;

// The crash of a run that ended in failure though every case it read passed or was skipped: each of `files` to the line
// saying so; empty when the run passed, read no case, or a case of it failed.
function findExitCrashes(ran, cases, files) {
  const allPassed = cases.length > 0 && cases.every((c) => NOT_FAILED.has(c.outcome));
  if (ran.passed || !allPassed) return new Map();
  return new Map(files.map((f) => [f, `the run ${sayEndedThoughPassed(ran)}`]));
}

// The test files of the group stopped early (early-stops.mjs' findEarlyStops): { stops, unreadRecord }, each stop with
// `count`, the cases the run read from its file.
function findCountedStops(run, cases) {
  const watched = { tree: run.tree, isInstalled: (path) => isInstalledPath(run.commands, path) };
  const found = findEarlyStops(watched, run.group, nameExitRecordPath(run.out));
  for (const stop of found.stops.values()) stop.count = cases.filter((c) => c.file === stop.file).length;
  return found;
}

// The crashes `crashOf`, and each other file of the group crashed by `unreadRecord` when the run's exit record could not
// be read (findEarlyStops'): a new map.
const addUnreadRecord = (crashOf, group, unreadRecord) =>
  new Map([...(unreadRecord ? group.map((file) => [file, unreadRecord]) : []), ...crashOf]);

// One run of runTests over a group of files: a promise of { group, ran, cases, exitCrashed, stops }, each case of a
// crashed or stopped file unknown, `exitCrashed` whether only the run's end crashed them (findExitCrashes), `stops`
// the files stopped early (findCountedStops). `run`: { tree, commands, adapter, env, group, out }.
async function runGroup(run) {
  const { ran, cases } = await runCases(run, run.group, run.out);
  const { stops: stopOf, unreadRecord } = findCountedStops(run, cases);
  const exitCrashOf = findExitCrashes(ran, cases, run.group);
  const crashOf = exitCrashOf.size ? exitCrashOf : await findCrashesAlone(run, cases, crashedFiles(cases, run.group));
  const marked = markStopped(unknownMarked(cases, addUnreadRecord(crashOf, run.group, unreadRecord)), stopOf);
  return { group: run.group, ran, cases: marked, exitCrashed: exitCrashOf.size > 0, stops: [...stopOf.values()] };
}

// The lines a run says beside its cases: when it read no case, how many files it ran, how it ended and its last lines;
// when only its end crashed it (findExitCrashes), how it ended and its last lines; else none.
function listRunEndLines({ group, ran, cases, exitCrashed }, label) {
  const files = plural(group.length, "test file");
  if (!cases.length) return [`${label}: no case read from the run of ${files}: ${ran.why || "exit 0"}`, ...tailLines(ran.tail)];
  if (!exitCrashed) return [];
  return [`${label}: the run of ${files} ${sayEndedThoughPassed(ran)}; its last lines:`, ...tailLines(ran.tail)];
}

// `beforeTests`' steps run at the root of a tree, each line handed to `say`, one of its own starting with `label`: a
// promise. `run`: { tree, commands, words, label }.
export const runTreeBeforeTests = ({ tree, commands, words, label }, say) =>
  runBeforeTests({ root: tree, commands, words }, (l) => say(l.startsWith(" ") ? l : `${label}: ${l}`));

// The runs of the test files in a tree, each { group, ran, cases, exitCrashed, stops }: a promise of them, each test
// file stopped early said first (`words.listStopLines`), then a run that read no case, or whose end alone crashed it
// (listRunEndLines). `run` and `say` as runTreeCases' are.
async function runTreeGroups(run, say) {
  const { tree, commands, adapter, files, results, label, pool = runInPool } = run;
  if (!run.beforeTestsRan) await runTreeBeforeTests(run, say);
  mkdirSync(results, { recursive: true });
  const env = commandEnv(tree);
  const tasks = splitIntoGroups(files, commands.filesPerRun).map((group, k) => () => runGroup(
    { tree, commands, adapter, env, group, out: join(results, `results-${k + 1}`) }));
  const read = await pool(tasks);
  for (const line of read.flatMap((r) => r.stops.flatMap((stop) => run.words.listStopLines(stop, label)))) say(line);
  for (const line of read.flatMap((r) => listRunEndLines(r, label))) say(line);
  return read;
}

// `beforeTests`' steps run at the root of the worktree `setup` holds (setUpTests's), each line handed to `say`: a promise.
export async function runBeforeTests({ root, commands, words }, say) {
  const before = commands.beforeTests ?? [];
  if (before.length) await firstRedStep({ root, steps: before, words }, (l) => say(l.startsWith(" ") ? l : `beforeTests: ${l}`));
}

// runCases' arguments for one test file: `{files}` the file, `{out}` the results file, an argument holding `{case}`
// once per id kept.
const expandArgumentsForCases = (argv, { file, keep, out }) => argv.flatMap((argument) => {
  if (argument === FILES) return [file];
  const outFilled = argument.replaceAll(OUT, out);
  return outFilled.includes(CASE) ? keep.map((id) => outFilled.replaceAll(CASE, id)) : [outFilled];
});

// The folder a test files' pattern holds its files in, the parts before the first holding a wildcard, ending in "/";
// "" for a pattern starting with one (`**/*.test.ts`), which names no folder.
function findPatternFolder(pattern) {
  const fixed = [];
  for (const part of pattern.split("/").slice(0, -1)) {
    if (WILDCARD.test(part)) break;
    fixed.push(part);
  }
  return fixed.length ? `${fixed.join("/")}/` : "";
}

// Whether a path from the root lies in the project's install (`commands.install`) or a folder of installed packages.
const isInstalledPath = (commands, path) =>
  path.startsWith(`${commands.install}/`) || path.split("/").some((part) => INSTALLED.has(part));

// Whether an absolute path is the project's code of the worktree `setup` holds (setUpTests's), the question the test
// sweep's coverage asks: `makeProjectCodeMatcher(setup)(file)`, its path from the root, else null. A file outside the root,
// in the install or a folder of installed packages, under .run/, matching a test file's pattern or in the folder a
// pattern holds its test files in (a test helper) is none.
export const makeProjectCodeMatcher = ({ root, commands, isTest }) => {
  const testFolders = listTestPatterns(commands).map(findPatternFolder).filter(Boolean);
  const isTestSide = (path) => isTest(path) || testFolders.some((folder) => path.startsWith(folder));
  return (file) => {
    const path = pathFrom(root, file);
    if (!path || path.startsWith(".run/")) return null;
    return isInstalledPath(commands, path) || isTestSide(path) ? null : path;
  };
};

// How a run of one test file crashed, read before its cases are kept to the file's: { found, lastLines }, the words
// saying it and the run's last lines (none for a crash a case of no file says); null when it did not crash.
function findFileCrash(ran, cases, file) {
  const crash = crashedFiles(cases, [file]).get(file);
  if (crash !== undefined) return { found: crash, lastLines: [] };
  if (findExitCrashes(ran, cases, [file]).size) return { found: `it ${sayEndedThoughPassed(ran)}; its last lines:`, lastLines: tailLines(ran.tail) };
  const isUnread = !cases.length && !ran.passed;
  return isUnread ? { found: `no case read from it (${ran.why}); its last lines:`, lastLines: tailLines(ran.tail) } : null;
}

// One run of `argv` over the test file at the root of the worktree `setup` holds, under its environment with
// `addedEnv`'s variables over it and the exit watch loaded, its results file at `out`: a promise of { ran, cases,
// stop, crash }, `cases` every case the run read, `stop` the file's early stop as `words.sayStop` says it,
// { step, found }, else null, `crash` findFileCrash's, or the words saying the run's exit record could not be read, its
// `found` as `words.showCrashText` shows it.
async function runFile(setup, argv, { file, addedEnv, out }) {
  const { root, commands, adapter, words } = setup;
  const env = addExitWatch(Object.assign(commandEnv(root), addedEnv), nameExitRecordPath(out));
  const ran = await runCommandWithin(argv, { cwd: root, env, timeout: testRunLimit(1) });
  const cases = adapter.cases({ root, files: [file], output: ran.tail, results: out });
  const { stops, unreadRecord } = findCountedStops({ tree: root, commands, group: [file], out }, cases);
  const stop = stops.get(file);
  const crash = unreadRecord ? { found: unreadRecord, lastLines: [] } : findFileCrash(ran, cases, file);
  const shownCrash = crash && { ...crash, found: words.showCrashText(crash.found) };
  return { ran, cases, stop: stop ? words.sayStop(stop) : null, crash: shownCrash };
}

// The test file `run.file` run whole by runTests (runFile): `run` { file, addedEnv, out }.
export const runFileWhole = (setup, run) => runFile(setup, expandArguments(setup.commands.runTests, [run.file], run.out), run);

// The test file `run.file` run by runCases with only the cases `run.keep` names, ids as the adapter reads them
// (runFile): `run` { file, keep, addedEnv, out }.
export const runFileKeeping = (setup, run) => runFile(setup, expandArgumentsForCases(setup.commands.runCases, run), run);

// The cases of the test files run in a tree, in the files' order: a promise of them, each line said handed to `say`,
// a line of its own starting with `label`. `run`: { tree, commands, adapter, files, results, label, pool,
// beforeTestsRan }, `results` a folder for the results files, `pool` a makeSharedPool pool the runs take their turns in
// (none: one of their own), `beforeTestsRan` true when the caller already ran the tree's `beforeTests`
// (runTreeBeforeTests), else they run first.
export const runTreeCases = async (run, say) => (await runTreeGroups(run, say)).flatMap((r) => r.cases);

// The test files of the worktree `setup` holds (setUpTests's) that its patterns match, each a plain file inside the root
// with no link on the way: a file reached through a linked folder is not among them.
export const listWorktreeTests = ({ root, isTest }) =>
  workingFiles(root).filter(isTest).map((f) => workingFile(root, f)).filter(Boolean);

// The test files of a run of several, each { file, seconds, summed: true }, its seconds its cases' times summed; a file
// none of whose cases has a time is left out.
function sumCaseSeconds(run) {
  const seconds = new Map();
  const timed = run.cases.filter((c) => Number.isFinite(c.time) && run.group.includes(c.file));
  for (const c of timed) seconds.set(c.file, (seconds.get(c.file) ?? 0) + c.time);
  return [...seconds].map(([file, sum]) => ({ file, seconds: sum, summed: true }));
}

// Each test file's seconds by the runs that ran it, each { file, seconds, summed }: a run of one file gives it the run's
// own, a run of several each file its cases' times summed (sumCaseSeconds).
const collectFileSeconds = (runs) => runs.flatMap((r) =>
  (r.group.length === 1 ? [{ file: r.group[0], seconds: r.ran.seconds, summed: false }] : sumCaseSeconds(r)));

// The SLOWEST_MAX test files of the runs, slowest first, each with its seconds: { timed, slowest, untimed }, `timed`
// every file timed (collectFileSeconds'), `untimed` how many files no time was read for.
function findSlowest(runs) {
  const timed = collectFileSeconds(runs);
  const untimed = runs.reduce((n, r) => n + r.group.length, 0) - timed.length;
  const slowest = timed.sort((a, b) => b.seconds - a.seconds).slice(0, SLOWEST_MAX);
  return { timed, slowest, untimed };
}

// The test files a run failed, in the files' order: each holding a failed or unknown case, and each of a run that read
// no case.
const listFailedFiles = (files, runs, failed) => {
  const named = new Set([...failed.map((c) => c.file), ...runs.filter((r) => !r.cases.length).flatMap((r) => r.group)]);
  return files.filter((f) => named.has(f));
};

// The green's `{tests}` step in the worktree `setup` holds (setUpTests's): `files`, by their paths from its root, else
// every test file of it (listWorktreeTests), run by name in place, its results in a throwaway folder of the OS temp folder,
// removed after. Says each failed or unknown case with its detail under its file, then the total line, then the slowest
// test files (findSlowest), in `setup.words`; a run that read no case is said. A promise of { passes, failed, cases, files }: whether every case passed or was skipped, every run
// reading one, the test files that failed (listFailedFiles), every case read and the test files run.
export async function runTestsStep(setup, say, files = listWorktreeTests(setup)) {
  const started = Date.now();
  if (!files.length) say(`${TESTS_LABEL}: no file matches ${setup.patternsLine}`);
  const results = mkdtempSync(join(tmpdir(), "roadkeeper-green-tests-"));
  try {
    const runs = await runTreeGroups({ ...setup, tree: setup.root, files, results, label: TESTS_LABEL }, say);
    const cases = runs.flatMap((r) => r.cases);
    const failed = cases.filter((c) => !NOT_FAILED.has(c.outcome));
    for (const line of setup.words.listedByFile(failed)) say(line);
    const noCaseFileCount = runs.filter((r) => !r.cases.length).flatMap((r) => r.group).length;
    const passes = cases.length > 0 && !failed.length && !noCaseFileCount;
    say(setup.words.totalLine({ cases, files, failed, noCaseFileCount, seconds: (Date.now() - started) / 1000 }));
    for (const line of setup.words.slowestLines(findSlowest(runs))) say(line);
    return { passes, failed: listFailedFiles(files, runs, failed), cases, files };
  } finally {
    rmSync(results, { recursive: true, force: true });
  }
}
