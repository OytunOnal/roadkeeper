// @level application
// Roadkeeper — the test sweep's runs: every test file of the suite run whole once, side by side as the project tools'
// `runSideBySide` allows (one at a time where a stack's runs share one build output), then each test file
// the cards name run without every card's cases, then, when several cards share it, without each card's cases alone;
// every run under each coverage reader, its data and results in a folder of its own the run folders it is handed make
// (open-run-folders.mjs), removed once read. A reader that could not read a carded file's whole run says so on each of its
// cards. A line the whole run reached and a left-out run did not is lost: a card's own lines are those lost without its
// cases alone, every carded case of the file for a file of one card; a line lost only without them all is the file's,
// said once for it. A line another test file's whole run reached is dropped from both: what is left only those
// cases reach in the whole suite. A run keeping no case is not run: it reaches nothing, as the file deleted would. A
// run that stopped its file early or crashed refuses the sweep, the step first, naming the run: no card rests on it.

import { nounFor, shownName } from "../../_text.mjs";
import { joinReaches, linesLost, Reach } from "./reached-lines.mjs";

export const LABEL = "test-sweep"; // each line the sweep says starts with it
// the fix when a left-out run ran a case it was given to leave out
const CASES_NOT_CHOSEN = "make `runCases` in docs/roadkeeper/commands.json run only the cases its {case} arguments "
  + "name: its run of a test file ran a case it was to leave out";

// The words naming the test file's whole run.
const nameWholeRun = (file) => `${shownName(file)}'s whole run`;

// The words naming the test file's run without the cases of the cards numbered `cards`.
const nameRunWithout = (file, cards) =>
  `${shownName(file)}'s run without ${nounFor(cards.length, "card")} ${cards.join(", ")}'s cases`;

// The lines refusing the sweep when a run (coveredRun's) stopped its file early or crashed, the step first, naming the
// run (nameWholeRun's or nameRunWithout's `name`); none when it finished.
function listRunEndRefusal({ stop, crash }, name) {
  if (stop) return [`${LABEL}: ${stop.step}, then run the sweep again: ${name} stopped early`, `${LABEL}: ${stop.found}`];
  if (!crash) return [];
  return [`${LABEL}: fix the crash in ${name}, then run the sweep again`, `${LABEL}: ${name} crashed: ${crash.found}`, ...crash.lastLines];
}

// What the coverage readers read of a run in `folder`, each skipped data file said: { reach, unread }, `reach` what
// they read joined, `unread` what the readers that could not read their code say (coverage-readers.mjs's `unread`).
function readRunCoverage(sweep, folder, name) {
  const readings = sweep.folders.read(folder);
  for (const r of readings.filter((x) => x.skipped)) sweep.say(`${LABEL}: ${r.skipped} of ${r.name}'s coverage files, sources or script URLs in run ${name} not read: over the cap, not its data or naming no file`);
  return { reach: joinReaches(readings.map((r) => r.reached)), unread: readings.map((r) => r.unread).filter(Boolean) };
}

// One run of the test file under every coverage reader by `start` (the project tools' runWhole or runKeeping), in the
// folder `name` names under the work folder, removed once read: a promise of { ran, cases, stop, crash, reach, unread },
// its cases those of the file, `stop` and `crash` the project tools' read of how the run ended.
async function coveredRun(sweep, start, { file, keep, name }) {
  const { run, folder } = sweep.folders.make({ file, keep, name });
  try {
    const { ran, cases, stop, crash } = await start(run);
    return { ran, cases: cases.filter((c) => c.file === file), stop, crash, ...readRunCoverage(sweep, folder, name) };
  } finally {
    sweep.folders.remove(folder);
  }
}

// The test file run whole under every coverage reader (coveredRun): a promise of { ran, cases, stop, crash, reach,
// unread }.
const wholeRun = (sweep, { file, name }) => coveredRun(sweep, sweep.runs.runWhole, { file, name });

// The test file run keeping only the cases `keep`, as its whole run read them (coveredRun); none kept runs nothing and
// reaches nothing.
async function keepingRun(sweep, { file, keep, name }) {
  if (!keep.length) return { ran: null, cases: [], stop: null, crash: null, reach: new Reach(), unread: [] };
  return coveredRun(sweep, sweep.runs.runKeeping, { file, keep, name });
}

// Every test file of the suite and every carded one run whole, side by side: a promise of a Map of each file to its
// wholeRun.
async function suiteRuns(sweep, cardedFiles) {
  const files = [...new Set([...sweep.runs.testFiles(), ...cardedFiles])];
  const wholes = await sweep.runs.runSideBySide(files.map((file, k) => () => wholeRun(sweep, { file, name: `suite-${k + 1}` })));
  return new Map(files.map((file, k) => [file, wholes[k]]));
}

// The lines refusing the sweep for the first whole run (suiteRuns') that stopped its file early or crashed: {
// refusedLines }, else null.
function findEndedWhole(wholes) {
  for (const [file, whole] of wholes) {
    const lines = listRunEndRefusal(whole, nameWholeRun(file));
    if (lines.length) return { refusedLines: lines };
  }
  return null;
}

// The lines the whole run lost when the file ran without `leftOut` (a Set of case ids), the cases of the cards
// numbered `cards`: a promise of { lost }, or { refusedLines } when it stopped its file early or crashed, or ran one
// of them anyway. `whole`: wholeRun's, `read` each case it read, once by its id.
async function lostWithout(sweep, { file, whole, read, leftOut, cards, name }) {
  const left = await keepingRun(sweep, { file, keep: read.filter((c) => !leftOut.has(c.id)), name });
  const ended = listRunEndRefusal(left, nameRunWithout(file, cards));
  if (ended.length) return { refusedLines: ended };
  if (left.cases.some((c) => leftOut.has(c.id))) return { refusedLines: [`${LABEL}: ${CASES_NOT_CHOSEN}`] };
  return { lost: linesLost(whole.reach, left.reach) };
}

// The first case of `fileCards` the whole run did not read: { card, what } or null.
function findUnreadCase(fileCards, ids) {
  for (const card of fileCards) {
    const missing = card.cases.findIndex((id) => !ids.includes(id));
    if (missing >= 0) return { card: card.number, what: `its case ${missing + 1} is not a case its test file ran` };
  }
  return null;
}

// Each card's own lines lost when several cards share the file: a promise of { alone, shared }, `alone` the cards'
// reaches in their order, `shared` what only all of them together reached, or { refusedLines }. `file`: { file, whole,
// read, lostAll, index }.
async function narrowToCards(sweep, file, fileCards) {
  const alone = [];
  for (const card of fileCards) {
    const leftOut = new Set(card.cases);
    const without = await lostWithout(sweep, { ...file, leftOut, cards: [card.number], name: `file-${file.index}-without-card-${card.number}` });
    if (!without.lost) return without;
    alone.push(linesLost(without.lost, new Reach(), file.lostAll));
  }
  return { alone, shared: linesLost(file.lostAll, joinReaches(alone)) };
}

// The lines one test file's cards lost: a promise of { alone, shared } (narrowToCards'), or { fault: { card, what } }
// or { refusedLines }. `whole`: wholeRun's run of the file.
async function fileLost(sweep, { file, index, whole }, fileCards) {
  if (!whole.cases.length) return { fault: { card: fileCards[0].number, what: `its file's run read no case (${whole.ran.why || "exit 0"})` } };
  const read = [...new Map(whole.cases.map((c) => [c.id, c])).values()];
  const unread = findUnreadCase(fileCards, read.map((c) => c.id));
  if (unread) return { fault: unread };
  const [leftOut, cards] = [new Set(fileCards.flatMap((c) => c.cases)), fileCards.map((c) => c.number)];
  const all = await lostWithout(sweep, { file, whole, read, leftOut, cards, name: `file-${index}-without-all` });
  if (!all.lost) return all;
  if (fileCards.length === 1) return { alone: [all.lost], shared: new Reach() };
  return narrowToCards(sweep, { file, whole, read, lostAll: all.lost, index }, fileCards);
}

// The lines of the suite's other test files' whole runs (suiteRuns'), joined: a reach.
const otherFilesReach = (wholes, file) => joinReaches([...wholes].filter(([other]) => other !== file).map(([, w]) => w.reach));

// One test file's cards' coverage in the whole suite: a promise of { coverage, shared }, each card's { alone, unread }
// in the cards' order and the file's lines only its cards together reached, a line another test file reached dropped
// from both; or { fault } or { refusedLines }.
async function fileCoverage(sweep, { file, index, wholes }, fileCards) {
  const whole = wholes.get(file);
  const lost = await fileLost(sweep, { file, index, whole }, fileCards);
  if (!lost.alone) return lost;
  const others = otherFilesReach(wholes, file);
  return { coverage: lost.alone.map((own) => ({ alone: linesLost(own, others), unread: whole.unread })),
    shared: linesLost(lost.shared, others) };
}

// Each card's coverage lines, from the whole suite's runs and the runs of the test files the cards name: a promise of
// { coverage, shared }, `coverage` each card's { alone, unread } (a reach, and what the readers say) in the cards'
// order, `shared` each file's lines only its cards together reached, { file, lines }, for a file whose cards
// share some; or { fault: { card, what } }, a card naming a case its file's run did not read, or whose file's run read
// none; or { refusedLines }, the lines refusing the sweep, each starting with LABEL: the step fixing the commands file
// when a run ran a case it was to leave out, or, step first, which run stopped its file early or crashed
// (listRunEndRefusal). `sweep`, the adapters it calls: { runs, folders, say }, `runs` the project tools' testFileRuns, `folders` the run folders the runs write in (open-run-folders.mjs's
// openRunFolders), `say` what takes each line said.
export async function sweepCoverage(sweep, cards) {
  const files = [...new Set(cards.map((c) => c.file))];
  const wholes = await suiteRuns(sweep, files);
  const ended = findEndedWhole(wholes);
  if (ended) return ended;
  const byCard = new Map();
  const shared = [];
  for (const [index, file] of files.entries()) {
    const fileCards = cards.filter((c) => c.file === file);
    const found = await fileCoverage(sweep, { file, index: index + 1, wholes }, fileCards);
    if (!found.coverage) return found;
    for (const [k, card] of fileCards.entries()) byCard.set(card.number, found.coverage[k]);
    if (found.shared.size) shared.push({ file, lines: found.shared });
  }
  return { coverage: cards.map((c) => byCard.get(c.number)), shared };
}
