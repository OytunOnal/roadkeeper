// @level main
// Roadkeeper — the test sweep's entry: the cards file checked (lib/cards-file.mjs), each carded test file run whole and
// without its cards' cases under the coverage readers (lib/sweep-runs.mjs), handed the project tools' runs and the
// run folders on disk (lib/open-run-folders.mjs), and the cards' lines written as JSON (lib/format-card-lines.mjs);
// with no `runCases` in the commands file, the lines written with no run, each card saying it was not read for
// coverage. Reads the cards file only inside the project root, a plain file with no link on the way, under CARDS_CAP;
// runs a card's file only when it is a plain file there with no link on the way, matching the test files' patterns, no
// part of its path starting with `-`. Writes only under the root's .run/: the runs' data in WORK_FOLDER, removed once
// the lines are written or the sweep stops, and the lines file in LINES_FOLDER.

import { lstatSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { insideRoot, noLinkOnTheWay, readGivenFile, replaceFile } from "../_files.mjs";
import { testFileRuns } from "../project-tools/project-tools.mjs";
import { formatCardLines } from "./lib/format-card-lines.mjs";
import { readCards } from "./lib/cards-file.mjs";

// the cards file's format, the contract between the test-reader agents and the sweep command: --help prints it
export { CARDS_FORMAT } from "./lib/cards-format.mjs";
import { openRunFolders } from "./lib/open-run-folders.mjs";
import { LABEL, sweepCoverage } from "./lib/sweep-runs.mjs";

const LINES_FOLDER = [".run", "test-sweep"]; // under the root: run output, which git ignores
const LINES_FILE = "card-lines.json"; // the cards' lines file's name in LINES_FOLDER
const WORK_FOLDER = [".run", "test-sweep-runs"]; // under the root: the runs' data and results, removed after
const CARDS_CAP = 1024 * 1024; // bytes of the cards file: 500 cards of a long reason each
// the fix when the commands file cannot leave cases out: no test file is run, and each card says it was not read
const ADD_RUN_CASES = "add `runCases` to docs/roadkeeper/commands.json: runTests' arguments and one holding {case}, "
  + "repeated for each case kept";

// Whether a card's file, a test file's path from the root, names a plain file there with no link on the way.
function isPlainFileIn(root, path) {
  const file = join(root, ...path.split("/"));
  try { return noLinkOnTheWay(root, file) && lstatSync(file).isFile(); } catch { return false; }
}

// What the first card whose file cannot be run breaks: { card, what } or null. Its file must hold no part a runner
// would read as an option, match the test files' patterns, and be a plain file in the project.
function findUnrunnableFile(runs, cards) {
  for (const card of cards) {
    if (card.file.split("/").some((part) => part.startsWith("-"))) return { card: card.number, what: "no part of its file's path may start with -" };
    if (!runs.isTestFile(card.file)) return { card: card.number, what: `its file must be a test file, one matching ${runs.patternsLine}` };
    if (!isPlainFileIn(runs.root, card.file)) return { card: card.number, what: "its file must be a plain file in the project, with no link on the way" };
  }
  return null;
}

// The cards checked, their files held to the test files' patterns: { cards, shown } or { refused }, the line to say.
function checkedCards(runs, { dir, cardsFile }) {
  const cardsText = readGivenFile({ root: runs.root, dir, given: cardsFile }, { noun: "a cards file", cap: CARDS_CAP });
  if (cardsText.refused) return cardsText;
  const { cards, fault } = readCards(cardsText.text);
  const cardFault = fault ?? findUnrunnableFile(runs, cards);
  if (!cardFault) return { cards, shown: cardsText.shown };
  if (cardFault.card === null) return { refused: `write ${cardsText.shown} as one JSON array of cards (--help shows a card); ${cardFault.what}` };
  return { refused: `fix card ${cardFault.card} in ${cardsText.shown}: ${cardFault.what}` };
}

// The cards' lines file written into `folder` for the cards and their coverage (sweepCoverage's { coverage, shared }):
// { written }, its path.
function writeLinesFile(folder, cards, { coverage, shared }) {
  const written = join(folder, LINES_FILE);
  replaceFile(written, formatCardLines(cards, coverage, shared));
  return { written };
}

// The cards' coverage read from runs in `work`, beforeTests' steps first: a promise of { coverage } or { refusedLines }
// (sweepCoverage's).
async function readCoverage(runs, { cards, shown, work }, say) {
  if (runs.noInstallLine) say(`${LABEL}: ${runs.noInstallLine}`);
  await runs.runBefore((line) => say(line.startsWith(" ") ? line : `${LABEL}: ${line}`));
  const folders = openRunFolders(work, { root: runs.root, codeFile: runs.codeFile, collectsCoverage: runs.collectsCoverage });
  const found = await sweepCoverage({ runs, folders, say }, cards);
  if (found.fault) return { refusedLines: [`${LABEL}: fix card ${found.fault.card} in ${shown}: ${found.fault.what}`] };
  return found;
}

// `task` awaited with `folder` made empty first and removed after, however it ends: a promise of what it gives.
async function inEmptyFolder(folder, task) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  try { return await task(); } finally { rmSync(folder, { recursive: true, force: true }); }
}

// The runs in `work`, the coverage read and the lines file written into `folder`: a promise of { written }, its path,
// or { refusedLines }.
const runAndWrite = (runs, { cards, shown, folder, work }, say) => inEmptyFolder(work, async () => {
  const found = await readCoverage(runs, { cards, shown, work }, say);
  return found.coverage ? writeLinesFile(folder, cards, found) : found;
});

// The lines file written into `folder` with no test file run, each card saying it was not read for coverage:
// { written }.
function writeUnread({ cards, folder }, say) {
  say(`${LABEL}: no test file run, no card read for coverage: ${ADD_RUN_CASES}`);
  const unread = [`Its code was not read for coverage: ${ADD_RUN_CASES}.`];
  return writeLinesFile(folder, cards, { coverage: cards.map(() => ({ alone: null, unread })), shared: [] });
}

// The test sweep of the project at the worktree holding `dir`, on the cards file `cardsFile` (a path from `dir`, or
// absolute), each line handed to `say`: a promise of the exit code, 0 with the cards' lines written and their path
// said, 1 when it stops on a line naming the fix, no lines written. A commands file with no `runCases` runs no test
// file: the lines are written, each card saying it was not read for coverage.
export async function writeSweepLines({ dir, cardsFile }, say) {
  const stop = (line) => { say(`${LABEL}: ${line}`); return 1; };
  const runs = testFileRuns(dir);
  if (runs.refused) return stop(runs.refused);
  const checked = checkedCards(runs, { dir, cardsFile });
  if (checked.refused) return stop(checked.refused);
  const [folder, work] = [join(runs.root, ...LINES_FOLDER), join(runs.root, ...WORK_FOLDER)];
  const outside = [LINES_FOLDER, WORK_FOLDER].find((f) => !insideRoot(runs.root, join(runs.root, ...f, LINES_FILE)));
  if (outside) return stop(`make ${outside.join("/")} a plain folder inside the project, or remove it; it is a link or outside it`);
  const outcome = runs.selectsCases ? await runAndWrite(runs, { ...checked, folder, work }, say) : writeUnread({ ...checked, folder }, say);
  if (outcome.refusedLines) { for (const line of outcome.refusedLines) say(line); return 1; }
  say(`${LABEL}: cards' lines written to ${outcome.written}`);
  return 0;
}
