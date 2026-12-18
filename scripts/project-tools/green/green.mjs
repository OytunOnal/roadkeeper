// @level main
// Roadkeeper — the green's flow, the project tools' green and its run without the tests: the structure check first, the
// commands file's steps, the doc tests alone or the stepped mode on a tree near a stamped one, a red run recorded and
// its one rerun, and the tested tree stamped. It wires the green's inputs and doc tests and its rerun (lib/,
// application and domain, private) with the project tools' tested tree, green stamp, kept trees, steps run and
// worktree (../lib/, infrastructure) and test runs (../test-run/), handed the project tools' adapters, words, file
// patterns and recorded edges.
//
// What the green reads, under the root of the worktree it is given: docs/roadkeeper/commands.json
// (../lib/commands-file.mjs), the lint rules' copy, roadkeeper-lint/, against the plugin's scripts/lint/
// (../lib/rules-copy.mjs), docs/roadkeeper/dependency-rules.md and what the structure check reads, and the tracker
// snapshot. It writes the install's link into a linked worktree that has none and pins what the main checkout pins
// (../lib/worktree.mjs), and the green stamp, a red run's record and its passing suites' suite records in the main
// checkout's .run/ (../lib/suite-records.mjs); a rerun asks git for the change against the remote's default branch and
// reads its failed files' text (lib/green-rerun.mjs). The commands it runs are the project's own, run from the
// worktree's root, a `{tests}` step's over the test files git lists there, a rerun's over its red run's failed test
// files among them, and the doc tests' over the files the commands file names, none through a link, their results in a
// throwaway folder of the OS temp folder. A full green also reads those test files' text, each a plain file under the
// reader scan's cap, against the paths of the files `readByNothing` and `readByStepsOnly` list.

import { lstatSync } from "node:fs";
import { join } from "node:path";
import { todayLocal } from "../../_clock.mjs";
import { shortHash } from "../../_git.mjs";
import { report } from "../../structure/structure.mjs";
import { readTracker } from "../../tracker/tracker.mjs";
import { isTestsStep } from "../lib/commands-fields.mjs";
import { redAtStep, redOnTests, redRun, stampedRecord, writeRedRun, writeStamp } from "../lib/green-stamp.mjs";
import { isTreeKept } from "../lib/kept-trees.mjs";
import { nearStamp } from "../lib/near-stamp.mjs";
import { now } from "../lib/record-folder.mjs";
import { stepNamed } from "../lib/step-lines.mjs";
import { firstRedStep } from "../lib/steps-run.mjs";
import { formatUnwrittenLine, writeSuiteRecords } from "../lib/suite-records.mjs";
import { testedTree } from "../lib/tested-tree.mjs";
import { runTestsStep } from "../test-run/test-run.mjs";
import { NOT_IN_REPOSITORY, checkouts, findInstallRefusal, worktreeInstall, worktreeRoot } from "../lib/worktree.mjs";
import { docTestListsPass, readDocTestLists, readGreenInputs, runDocTestsAlone, runSteppedMode } from "./lib/green-doc-tests.mjs";
import { rerunnableRedRun } from "./lib/green-rerun.mjs";
import { rerunStampedLine } from "./lib/rerun-rule.mjs";

// whether the project holds dependency rules: anything at their path, so a link there reads as the check's unread line
const holdsRules = (root) => { try { lstatSync(join(root, "docs", "roadkeeper", "dependency-rules.md")); return true; } catch { return false; } };

// The structure check's lines said, where the project holds dependency rules: whether it holds no hard, unread or stale
// line. A project without them passes, the check not run.
function structurePasses(root, say) {
  if (!holdsRules(root)) return true;
  const said = report(root, { snapshot: readTracker(root, true).snap, today: todayLocal(), stamping: null, snapshotOptional: true });
  for (const line of said.lines) say(line);
  return !said.failed;
}

const STRUCTURE_CHECK = "the structure check"; // the step a structure red names in its red run

// The structure check run before the first step of a green, its run without the tests and a rerun (structurePasses),
// then `steps()` when it passes: a promise of null when all passed, else the red run to record, the structure check's
// when it went red there (../lib/green-stamp.mjs's redRun).
const runAfterStructureCheck = (root, say, steps) => structurePasses(root, say) ? steps() : Promise.resolve(redAtStep(STRUCTURE_CHECK));

// whether a `git -c` or GIT_CONFIG_* setting reaches this run: its green would hold only under that setting
const isConfigOverridden = () => Object.keys(process.env).some((k) => k.toUpperCase().startsWith("GIT_CONFIG_"));

// The green stamp written for the tested tree, when the steps left it as they found it: the green's exit code. `run`:
// { root, main, tree, install }, the worktree, its main checkout, the tested tree and the install folder; `red`, when
// it went green on a rerun, the red run rerun (green-stamp.mjs's redRun), which the stamp and its line name.
function stampTree(run, say, red) {
  const { root, main, tree, install } = run;
  if (tree && testedTree(root, install) !== tree) { say("green: red, the steps changed the tree"); return 1; }
  const isWritten = tree && !isConfigOverridden() && writeStamp(main, tree, red && { redDate: red.date, files: red.files });
  if (!isWritten) say("green: green, no stamp written");
  else say(red ? rerunStampedLine(shortHash(tree), red) : `green: stamped ${shortHash(tree)}`);
  return 0;
}

// Whether the worktree at `root` lacks the install folder `install` it needs, its install linked in first where it is
// a linked worktree with none (../lib/worktree.mjs): the step that installs it said when it does; else the line saying
// why none is linked, when there is one.
function isInstallMissing(root, install, say) {
  const { said } = worktreeInstall(root, install);
  const refusal = findInstallRefusal(root, install, said);
  if (refusal || said) say(`green: ${refusal || said}`);
  return Boolean(refusal);
}

// said before the steps run by a green whose commands file sets `runTests` but has no step `["{tests}"]`: its red
// names no test file
const NO_TESTS_STEP_LINE = 'green: make the test step `["{tests}"]` in `docs/roadkeeper/commands.json`, or a red test file cannot be rerun';

// The tree the green tests in the worktree at `root`: { root, main, tree, install }, `main` its main checkout, whose
// .run/ holds the green stamp, `tree` the tested tree (../lib/tested-tree.mjs).
const makeTestedRun = (root, install) => ({ root, main: checkouts(root).main, tree: testedTree(root, install), install });

// The start the green and its run without the tests share, in the worktree holding `bundle.dir`: { greenRun } to go
// on, the green run { run, commands, tests, words } (makeTestedRun's, readGreenInputs', the bundle's words), or { code }
// when it ends here: 2 refused with nothing run (no git repository, the inputs refused, the install missing), 0 for a
// tree the green stamp holds.
function startGreen(bundle, say) {
  const root = worktreeRoot(bundle.dir);
  if (!root) { say(`green: ${NOT_IN_REPOSITORY}`); return { code: 2 }; }
  const { code, commands, tests } = readGreenInputs({ ...bundle, root }, say);
  if (code !== undefined) return { code };
  if (isInstallMissing(root, commands.install, say)) return { code: 2 };
  const run = makeTestedRun(root, commands.install);
  return isTreeStamped(run, say) ? { code: 0 } : { greenRun: { run, commands, tests, words: bundle.words } };
}

// Whether the green stamp holds the run's tree (makeTestedRun's), said: such a tree runs nothing.
function isTreeStamped({ main, tree }, say) {
  const record = tree && stampedRecord(main, tree);
  if (record) say(`green: this tree (${shortHash(tree)}) ran green on ${record.date}; nothing run`);
  return Boolean(record);
}

// The `{tests}` step's run of the project's tests by `tests`, setUpTests's (../test-run/test-run.mjs), each line handed to
// `say`, a suite record, with its seconds, written for each passing test file on the tested tree
// (../lib/suite-records.mjs). `run`: makeTestedRun's.
async function runTestsRecording(tests, run, say) {
  const outcome = await runTestsStep(tests, say);
  const recorded = { cases: outcome.cases, suites: outcome.files, seconds: outcome.seconds };
  const unwrittenCount = run.tree ? writeSuiteRecords(run.main, run.tree, recorded) : 0;
  if (unwrittenCount) say(formatUnwrittenLine(unwrittenCount, "green"));
  return outcome;
}

// The commands file's steps from the `from`-th (0: every one), a `{tests}` step running the project's tests by `tests`,
// setUpTests's (runTestsRecording): a promise of null when all passed, else the red run to record
// (../lib/green-stamp.mjs's redRun): the test files a `{tests}` step failed and the step after it, or the step that went
// red. `run`: makeTestedRun's; `words`: the lines the runs say, the bundle's.
async function runGreenSteps({ run, commands, tests, words }, say, from = 0) {
  const { root } = run;
  const steps = commands.green;
  const testsStep = tests && ((sayTests) => runTestsRecording(tests, run, sayTests));
  const { at, tests: testsRun } = await firstRedStep({ root, steps, testsStep, from, words }, say);
  if (at < 0) return null;
  const failed = isTestsStep(steps[at]) ? (testsRun?.failed ?? []) : [];
  return failed.length ? redOnTests(failed, at + 1) : redAtStep(stepNamed(steps, at));
}

// The red run of the doc tests' run or the stepped mode's (lib/green-doc-tests.mjs's runDocTestsAlone,
// runSteppedMode): null when it passed, else its steps' red run or its doc tests'; no step runs after.
const findDocTestsRed = ({ passes, failed, red }) => {
  if (passes) return null;
  return red ?? (failed.length ? redOnTests(failed, null) : redAtStep("the doc tests"));
};

// the green run (startGreen's) with every `green` step but `["{tests}"]`, and no tests to run
const dropTestsStep = (greenRun) => ({
  ...greenRun, commands: { ...greenRun.commands, green: greenRun.commands.green.filter((s) => !isTestsStep(s)) }, tests: null,
});

// The stepped mode's red run (lib/green-doc-tests.mjs's runSteppedMode, findDocTestsRed), its steps run as
// runGreenSteps runs them: a promise of null when all passed. `greenRun`: startGreen's; `docTests`: runDocTestsAlone's.
const runStepsThenDocTests = async (greenRun, docTests, say) => findDocTestsRed(await runSteppedMode({
  ...docTests, runSteps: (sayStep) => runGreenSteps(dropTestsStep(greenRun), sayStep),
}, say));

// The red run written for the run's tested tree, a line saying `unwritten` when it could not be: red, exit 1.
function recordRed(run, red, { say, unwritten }) {
  if (!run.tree || !writeRedRun(run.main, run.tree, red)) say(`green: ${unwritten}`);
  say("green: red");
  return 1;
}

// The green's end once its steps ran: `red` null, the run's tree stamped (stampTree); else red, the red run recorded for
// the tree, keeping the mark of a rerun already run on it, so a tree reruns once.
function finishGreen(run, red, say) {
  if (!red) return stampTree(run, say);
  const rerun = run.tree ? redRun(run.main, run.tree)?.rerun : undefined;
  return recordRed(run, { ...red, rerun }, { say, unwritten: "its red run could not be recorded; --rerun-failed will not find it" });
}

// The red run `red`'s failed test files run alone, then the steps it never reached: a promise of null when all passed,
// else the rerun's red run (../lib/green-stamp.mjs's redRun). `greenRun`: startGreen's.
async function rerunRed(greenRun, red, say) {
  const outcome = await runTestsStep(greenRun.tests, say, red.files);
  if (!outcome.passes) return redOnTests(outcome.failed, null);
  return red.next === null ? null : runGreenSteps(greenRun, say, red.next);
}

// The rerun of the tested tree's red run (lib/green-rerun.mjs): refused, exit 2, with nothing run; else the structure
// check, then its failed test files run alone and the steps the red never reached, the tree stamped when all pass (exit
// 0), else red (exit 1), the rerun recorded on the red run. `greenRun`: startGreen's; `bundle`: the one the green was
// handed.
async function rerunGreen(greenRun, bundle, say) {
  const { run, tests } = greenRun;
  const { refusal, red } = rerunnableRedRun({ ...run, tests, recordedEdges: bundle.recordedEdges, adapters: bundle.adapters });
  if (refusal) { say(`green: ${refusal}`); return 2; }
  const redAfterRerun = await runAfterStructureCheck(run.root, say, () => rerunRed(greenRun, red, say));
  if (!redAfterRerun) return stampTree(run, say, red);
  const rerun = { date: now(), failed: redAfterRerun.files, step: redAfterRerun.step };
  return recordRed(run, { ...red, rerun }, { say, unwritten: "its rerun could not be recorded on its red run" });
}

// The line of a green that found no near stamp though some stamped trees could not be compared (nearStamp's answer).
const formatUncomparedLine = ({ uncompared, stampedCount }) =>
  `green: every step runs: git could not compare this tree with ${uncompared} of the ${stampedCount} stamped tree${stampedCount === 1 ? "" : "s"}`;

// said by a green whose tested tree's objects could not be kept (../lib/kept-trees.mjs): a refused or failing store
const UNKEPT_LINE = "green: this tree is not kept in .run/tested-trees/: a later green cannot compare with it";

// The green of the worktree holding `bundle.dir`, each line handed to `say`: a promise of its exit code, 0 green, 1
// red, 2 refused with nothing run. `bundle`: { dir, matches, words, adapters, recordedEdges }, the project tools'
// file patterns, the lines the runs say, the adapters and the structure module's reading of structure.json's edges. A
// rules copy differing from the plugin's is red with nothing run, before the stamp is read, so a plugin's new rules
// reach a stamped tree; a tree the green stamp holds is green with nothing run; a `docTests` or `notDocTests` entry
// naming no file is red with nothing run; a tree differing from a stamped one only in files no step reads
// (../lib/near-stamp.mjs) runs its doc tests alone, no structure check; failing that, one differing only in those and
// step-read files, `readByStepsOnly`'s, runs every step but `["{tests}"]`, then its doc tests, no structure check; any
// other is first held to the doc-test lists, red there with nothing run (lib/green-doc-tests.mjs), then to the
// structure check, red there with no step run, then runs every step. A `["{tests}"]` step runs the project's test
// files by `runTests`, as red-before and same-cases do (../test-run/test-run.mjs); a commands file holding one, or
// `docTests`, that cannot run them is refused. A red run of the steps or the doc tests is recorded for the tree;
// `rerun`, the green reruns that record's failed test files instead (rerunGreen).
export async function green(bundle, say, { rerun = false } = {}) {
  const { code, greenRun } = startGreen(bundle, say);
  if (code !== undefined) return code;
  const { run, commands, tests } = greenRun;
  const { root } = run;
  const { adapters } = bundle;
  const lists = readDocTestLists({ root, adapters }, commands);
  if (lists.missing) { say(`green: red, ${lists.missing}`); return 1; }
  if (rerun) return rerunGreen(greenRun, bundle, say);
  if (run.tree && !isTreeKept(run.main, run.tree)) say(UNKEPT_LINE);
  const findNearStamp = (patterns) => (run.tree ? nearStamp({ root, main: run.main, matches: bundle.matches }, run.tree, patterns) : null);
  const nearRead = findNearStamp(commands.readByNothing);
  const docTests = { tests, files: lists.docTests, tree: run.tree, near: nearRead?.near, adapters };
  if (nearRead?.near) return finishGreen(run, findDocTestsRed(await runDocTestsAlone(docTests, say)), say);
  const { readByNothing, readByStepsOnly } = commands;
  const steppedRead = readByStepsOnly.length ? findNearStamp([...readByNothing, ...readByStepsOnly]) : nearRead;
  if (steppedRead?.near) return finishGreen(run, await runStepsThenDocTests(greenRun, { ...docTests, near: steppedRead.near }, say), say);
  if (!docTestListsPass({ ...bundle, root, commands, named: lists.named }, say)) return 1;
  if (steppedRead?.uncompared) say(formatUncomparedLine(steppedRead));
  if (commands.runTests && !commands.green.some(isTestsStep)) say(NO_TESTS_STEP_LINE);
  return finishGreen(run, await runAfterStructureCheck(root, say, () => runGreenSteps(greenRun, say)), say);
}

// The green's steps but the tests in the worktree holding `bundle.dir` (the green's bundle), each line handed to
// `say`: a promise of its exit code, 0 passed, 1 red, 2 refused with nothing run. The structure check, then every
// `green` step but `["{tests}"]` in order, as the green runs them, stopping at the first red one; a tree the green
// stamp holds runs nothing. It writes no stamp and records no red run, so a rerun never reads it.
export async function greenWithoutTests(bundle, say) {
  const { code, greenRun } = startGreen(bundle, say);
  if (code !== undefined) return code;
  const red = await runAfterStructureCheck(greenRun.run.root, say, () => runGreenSteps(dropTestsStep(greenRun), say));
  if (red) { say("green: red"); return 1; }
  say("green: passed without the tests; no stamp written");
  return 0;
}
