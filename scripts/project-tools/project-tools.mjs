// @level main
// Roadkeeper — the project tools' entry, their one interface: a project's commands file, the green run from it, the
// project's copy of the plugin's lint rules, its tests run by name: red-before, same-cases and the test sweep's runs of
// one file, whole or keeping some cases, a change's reader tests,
// whether a commit may land, the check at write, a written file judged by the project's linter, and the borrowed
// install, the main checkout's linked into a linked worktree (borrow-install and the structure command). It wires the
// commands file's reader, the worktree and its install, the tested tree, the green stamp and the stamped tree near a
// tree, the steps run, the rules' copy, the reader scan, the landing check and the written file's lint (lib/,
// infrastructure, private), the stack adapters (adapters/, the seam), the green's flow (green/), the tests' runs
// (test-run/) and the structure module's file patterns.
//
// The green reads, writes and runs what green/green.mjs says. The copy command writes roadkeeper-lint/ alone.
// Red-before, same-cases and reader-tests read and run what lib/red-before.mjs, lib/same-cases.mjs and
// lib/reader-tests.mjs say.

import { join } from "node:path";
import { shortHash } from "../_git.mjs";
import { recordsDir } from "../_files.mjs";
import { branches } from "../_hook.mjs";
import { toSlashesWithoutLeadingDots } from "../_text.mjs";
import { globMatch, recordedEdges } from "../structure/structure.mjs";
import { green as greenOf, greenWithoutTests as greenWithoutTestsOf } from "./green/green.mjs";
import { counted, differenceLines, listedByFile, listStopLines, sayStop, showCrashText } from "./lib/case-outcome-lines.mjs";
import { namesDocTest } from "./lib/commands-fields.mjs";
import { NOT_A_PROJECT, hasNoCommandsFile, readCommands } from "./lib/commands-file.mjs";
import {
  commitFiles, heldByCommit, inCommitTree, inLastCommit, namedCommit, onDisk, pathInside, treeOf,
  uncommittedFiles, workingFile, workingFiles,
} from "./lib/commit-tree.mjs";
import { redRun, stampedRecord } from "./lib/green-stamp.mjs";
import { landingRefusal as landingRefusalOf } from "./lib/landing.mjs";
import { RUN_GREEN, mergeBase, remoteHolds, remoteHome } from "./lib/landing-asks.mjs";
import { OWN_STAMP_ONLY } from "./lib/landing-state.mjs";
import { changedFiles, nearStamp } from "./lib/near-stamp.mjs";
import { changeReaders, readerScan, readersThrough } from "./lib/reader-scan.mjs";
import { readerTests as readerTestsOf } from "./lib/reader-tests.mjs";
import { redBefore as redBeforeOf } from "./lib/red-before.mjs";
import { COPY_COMMAND, RULES_COPY, SUPPRESS_PURE_STEP, copyDiffers, writeCopy } from "./lib/rules-copy.mjs";
import { sameCases as sameCasesOf } from "./lib/same-cases.mjs";
import {
  findRecordsRefusal, formatUnwrittenLine, listRecordedTrees, readSuiteRecord, writeSuiteRecords,
} from "./lib/suite-records.mjs";
import { failLines, passLine } from "./lib/step-lines.mjs";
import { listNoCaseLines, slowestLines, totalLine } from "./lib/test-run-lines.mjs";
import { isPathFromRoot } from "./lib/json-shapes.mjs";
import { listWorktreeRunLists, listWorktreeTests, makeProjectCodeMatcher, makeSharedPool, makeTestFileMatcher, runBeforeTests,
  runFileKeeping, runFileWhole, runSweepTasks, runTestsStep, runTreeBeforeTests, runTreeCases, setUpTests, splitNamedFiles,
} from "./test-run/test-run.mjs";
import { testedTree } from "./lib/tested-tree.mjs";
import { NOT_IN_REPOSITORY, borrowInstall, checkouts, worktreeRoot } from "./lib/worktree.mjs";

// The lines the runs say, handed to each run (test-run/test-run.mjs's setUpTests, lib/steps-run.mjs's firstRedStep): the
// cases' (lib/case-outcome-lines.mjs), the steps' (lib/step-lines.mjs) and the `{tests}` step's (lib/test-run-lines.mjs).
const RUN_WORDS = Object.freeze({
  counted, differenceLines, listedByFile, listStopLines, sayStop, showCrashText, passLine, failLines, totalLine, listNoCaseLines, slowestLines });

// The adapters the use cases call, handed to each as one object (lib/red-before.mjs, lib/same-cases.mjs,
// lib/recorded-base.mjs, lib/reader-tests.mjs, lib/landing.mjs, green/green.mjs): git and
// the commit tree's files (lib/commit-tree.mjs, lib/near-stamp.mjs, lib/tested-tree.mjs, lib/worktree.mjs), the remote's
// default branch (lib/landing-asks.mjs), the disk's paths and a path's slashes (_text.mjs), the commands file and the
// rules' copy, the green stamp, the tests' runs (test-run/test-run.mjs), the reader scan and the suite records.
const ADAPTERS = Object.freeze({
  shortHash, treeOf, commitFiles, toSlashesWithoutLeadingDots, heldByCommit, inCommitTree, inLastCommit, namedCommit,
  onDisk, pathInside, uncommittedFiles, workingFile, workingFiles, changedFiles, nearStamp, testedTree, checkouts, pathJoin: join,
  branches, remoteHome, remoteHolds, mergeBase, redRun, stampedRecord,
  readCommands, COPY_COMMAND, RULES_COPY, copyDiffers,
  makeSharedPool, splitNamedFiles, runTreeBeforeTests, makeTestFileMatcher, setUpTests, runTestsStep, runTreeCases,
  listWorktreeRunLists, listWorktreeTests,
  changeReaders, readerScan, readersThrough,
  findRecordsRefusal, formatUnwrittenLine, listRecordedTrees, readSuiteRecord, writeSuiteRecords,
});

// What each use case is handed: the structure module's file patterns and edges, the runs' words and the adapters.
const USE_CASE_BUNDLE = Object.freeze({ matches: globMatch, recordedEdges, words: RUN_WORDS, adapters: ADAPTERS });

// Red-before and same-cases of the worktree holding `dir`, `args` the command's arguments but --root, each line handed
// to `say`: a promise of the exit code. A test-file pattern reads as the structure module's file patterns do; the
// edges red-before carries the named suites' test helpers through, and same-cases' base follows to its suite records,
// are the structure module's reading of structure.json.
export const redBefore = (dir, args, say) => redBeforeOf({ dir, args, ...USE_CASE_BUNDLE }, say);
export const sameCases = (dir, args, say) => sameCasesOf({ dir, args, ...USE_CASE_BUNDLE }, say);

// reader-tests of the worktree holding `dir`, `args` the command's arguments but --root, each line handed to `say`: a
// promise of the exit code (lib/reader-tests.mjs); READER_TESTS_RUN, its option running the reader tests found. The
// edges it follows are the structure module's reading of structure.json.
export const readerTests = (dir, args, say) => readerTestsOf({ dir, args, ...USE_CASE_BUNDLE }, say);
export { RUN as READER_TESTS_RUN } from "./lib/reader-tests.mjs";

// The test sweep's runs of one test file at a time in the worktree holding `dir` (test-run/test-run.mjs): { root,
// patternsLine, noInstallLine, selectsCases, collectsCoverage, isTestFile, codeFile, runBefore, runWhole, runKeeping },
// `noInstallLine` why no install is linked or null, `selectsCases` whether the commands file names `runCases`,
// `collectsCoverage` whether the stack adds its own coverage collector to a run, writing under the run's `out` folder,
// `isTestFile(path)` whether a path from the root stays inside it and matches the test files' patterns, `codeFile(path)`
// an absolute path's path from the root when it is the project's code, else null, `testFiles()` every test file of the
// worktree by its path from the root, `runBefore(say)` beforeTests' steps run, `runWhole(run)` a file run by runTests,
// `runKeeping(run)` by runCases with the cases `run.keep`, as a run of the file read them, each a promise of { ran, cases, stop, crash }, its
// file's early stop { step, found } and its run's crash { found, lastLines }, each null for none (test-run/test-run.mjs's
// runFile), `runSideBySide(tasks)` the tasks run as test-run/test-run.mjs's runSweepTasks does; or { refused }, why not.
export function testFileRuns(dir) {
  const setup = setUpTests({ dir, matches: globMatch, words: RUN_WORDS });
  if (setup.refused) return { refused: setup.refused };
  const { root, commands, adapter, said, patternsLine, isTest } = setup;
  return { root, patternsLine, noInstallLine: said, selectsCases: Boolean(commands.runCases), collectsCoverage: Boolean(adapter.collectorArguments),
    isTestFile: (path) => isPathFromRoot(path) && isTest(path), codeFile: makeProjectCodeMatcher(setup), testFiles: () => listWorktreeTests(setup),
    runBefore: (say) => runBeforeTests(setup, say), runWhole: (run) => runFileWhole(setup, run),
    runKeeping: (run) => runFileKeeping(setup, run), runSideBySide: (tasks) => runSweepTasks(setup, tasks) };
}

// The remote-tracking ref of a remote's default branch in the worktree at `root`, `remoteHome(root, remote, home)`: ""
// when the remote's name can hold none, the clone holds none, or git fails; an answer git gave is kept for the process's
// life.
export { remoteHome } from "./lib/landing-asks.mjs";

// The check at write's refusal of the file just written at `file`, an absolute path, judged by its project's
// `lintFile`, `writtenFileRefusal(file, project)`: only inside the session's project, the clone holding the folder
// `project`; a promise of the refusal's lines, each whole as the hook says it, none when the file passes or is not
// judged: the breaches' lines, the line of a cause the adapter names, what the project's suppression records say of the
// file, or the line saying where a linked worktree's install comes from (written-file-lint/written-file-lint.mjs);
// CHECK_AT_WRITE_HOOK, the hook's name its lines start with.
export { HOOK as CHECK_AT_WRITE_HOOK, writtenFileRefusal } from "./written-file-lint/written-file-lint.mjs";

// The plugin's lint rules copied into the project of the worktree holding `dir`, its RULES_COPY folder replaced whole,
// each line handed to `say`, the first copy carrying the inner levels' rule ending on the step that records its
// existing breaches: its exit code, 0 copied, 2 refused with nothing written.
export function copyLintRules(dir, say) {
  const root = worktreeRoot(dir);
  if (!root) { say(`copy-lint-rules: ${NOT_IN_REPOSITORY}`); return 2; }
  if (!recordsDir(root)) { say(`copy-lint-rules: ${NOT_A_PROJECT}`); return 2; }
  const { count, firstPure, refused } = writeCopy(root);
  say(refused ? `copy-lint-rules: ${refused}` : `copy-lint-rules: ${count} files copied into ${RULES_COPY}/`);
  if (firstPure) say(`copy-lint-rules: roadkeeper/inner-levels-pure is new in this copy; record its existing breaches: ${SUPPRESS_PURE_STEP}`);
  return refused ? 2 : 0;
}

// The borrowed install of the worktree holding `dir`, the commands file's `install` (lib/worktree.mjs), its line handed
// to `say`: its exit code, 0 with an install there to use, 1 with none, 2 refused with nothing done (no git repository,
// a commands file missing or malformed).
export function linkInstall(dir, say) {
  const root = worktreeRoot(dir);
  if (!root) { say(`borrow-install: ${NOT_IN_REPOSITORY}`); return 2; }
  const { commands, refused } = readCommands(root);
  if (refused) { say(`borrow-install: ${refused}`); return 2; }
  const { code, line } = borrowInstall(root, commands.install);
  say(`borrow-install: ${line}`);
  return code;
}

// The install folder `folder` of the worktree at `root`, the main checkout's linked in where it is a linked worktree
// with none and the two pin the same packages: { from, said }; the root of the worktree holding a folder, null outside
// one; and `sameClone(root, dir)`, whether the worktree at `root` belongs to the clone holding `dir` (lib/worktree.mjs).
export { sameClone, worktreeInstall, worktreeRoot } from "./lib/worktree.mjs";

// The green of the worktree holding `dir` and its run without the tests, each line handed to `say`: a promise of its
// exit code (green/green.mjs); `rerun`, the green reruns its red run's failed test files instead.
export const green = (dir, say, options) => greenOf({ dir, ...USE_CASE_BUNDLE }, say, options);
export const greenWithoutTests = (dir, say) => greenWithoutTestsOf({ dir, ...USE_CASE_BUNDLE }, say);

// The install folder the commands file of the project at `root` names, its path from the root, the stack's when it
// names none: { install }, null when the project holds no commands file or its stack has no install; or { refused },
// the commands file's reader's line; and the stack it names, null when the reader refuses the file or finds none
// (lib/commands-file.mjs).
export { readNamedInstall, readStack } from "./lib/commands-file.mjs";

// What a landing on the default branch is held to in the project at the worktree root `root`: null when nothing, the
// root holding no Roadkeeper docs folder or no commands file; else { patterns }, the commands file's readByNothing,
// OWN_STAMP_ONLY (lib/landing-state.mjs) where it names a doc test, whose green runs them and stamps the tree; or
// { refusal }, the line saying why the commands file cannot be read and naming the green.
export function landingRules(root) {
  if (!recordsDir(root) || hasNoCommandsFile(root)) return null;
  const { commands, refused } = readCommands(root);
  if (refused) return { refusal: `${refused}; then ${RUN_GREEN}` };
  return { patterns: namesDocTest(commands) ? OWN_STAMP_ONLY : commands.readByNothing };
}

// The refusal, in fixed words, the commit's hash and the green's command, of the first of `commits` (full hashes) that
// may not land from the worktree at `root`; null when each may: the remote's default branch, as its remote-tracking ref
// says, already holds it, its tree holds the green stamp, or it differs from a stamped tree only in files `patterns`
// names (OWN_STAMP_ONLY: none), the green's own inputs never among them. `landing`: { remote, home, commits,
// patterns }, the remote they land on and its default branch. A pattern reads as the structure module's file patterns
// do. Only reads: git and the green stamp (lib/landing.mjs, handed its adapters and the line a refusal ends on).
export const landingRefusal = (root, landing) =>
  landingRefusalOf({ root, main: checkouts(root).main, ...USE_CASE_BUNDLE, runGreen: RUN_GREEN }, landing);
