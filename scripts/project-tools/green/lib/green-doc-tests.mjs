// @level application
// Roadkeeper — the green's inputs and its doc tests: the commands file read, the tests' setup where a `{tests}` step or
// doc tests need it, and the lint rules' copy held to the plugin's; the lists `docTests` and `notDocTests` name; their
// check on a full green, each test file naming a path `readByNothing` or `readByStepsOnly` lists by the reader scan on
// paths alone, or reaching one through a file it imports where the project records its edges (reader-scan.mjs), in one
// of them; the doc tests run alone on a tree differing from a stamped one only in
// files no step reads; and the stepped mode, on one differing only in those and step-read files, running the entry's
// steps but the tests, then the doc tests. A file pattern reads through the `matches` the entry hands in. Reads the
// commands file, the tree's file list, its test files' and test helpers' text and its recorded edges; runs only the doc tests, through test-run.mjs; each
// through the adapters the entry hands in.

import { plural, shownName } from "../../../_text.mjs";
import { declaresDocTests, isTestsStep } from "../../lib/commands-fields.mjs";
import { isListedPath } from "../../lib/listed-path.mjs";

// The commands file of the project at `root` and, where a `{tests}` step or `docTests` needs it, its tests' setup
// (test-run.mjs): { commands, tests }, or { code }, the green's exit code once the line saying why is handed to `say`:
// 2 refused, 1 red for a rules copy differing from the plugin's. `place`: { root, matches, words, adapters }, `words`
// the lines the runs say (setUpTests's), `adapters` the commands file, rules copy and test run calls the entry hands in.
export function readGreenInputs({ root, matches, words, adapters }, say) {
  const { commands, refused } = adapters.readCommands(root);
  if (refused) { say(`green: ${refused}`); return { code: 2 }; }
  const needsTests = commands.green.some(isTestsStep) || declaresDocTests(commands);
  const tests = needsTests ? adapters.setUpTests({ dir: root, matches, words }) : null;
  if (tests?.refused) { say(`green: ${tests.refused}`); return { code: 2 }; }
  if (!adapters.copyDiffers(root)) return { commands, tests };
  say(`green: red, ${adapters.RULES_COPY}/ differs from the plugin's lint rules; copy them: ${adapters.COPY_COMMAND}`);
  return { code: 1 };
}

// The test files the commands file's list `key` (`docTests`, `notDocTests`) names, by their paths from the root `root`,
// each a plain file inside it with no link on the way: { files }, none when it names none; or { missing }, the line
// naming the first entry that names no such file.
function readNamedTests({ root, adapters }, commands, key) {
  const names = commands[key] ?? [];
  const files = names.map((name) => adapters.workingFile(root, name));
  const missingAt = files.indexOf(null);
  return missingAt < 0 ? { files: [...new Set(files)] }
    : { missing: `${key} names ${shownName(names[missingAt])}, no file of this tree` };
}

// The doc-test lists of the project at `place.root`: { docTests, named }, `docTests` the files `docTests` names, `named`
// those both lists name, as a set; or { missing }, the line naming the first entry, `docTests`' first, naming no file.
// `place`: { root, adapters }.
export function readDocTestLists(place, commands) {
  const [docTests, notDocTests] = [readNamedTests(place, commands, "docTests"), readNamedTests(place, commands, "notDocTests")];
  const missing = docTests.missing ?? notDocTests.missing;
  return missing ? { missing } : { docTests: docTests.files, named: new Set([...docTests.files, ...notDocTests.files]) };
}

// The files of the tree at `root` the commands file lists: { unread, stepRead }, those `readByNothing` names, and the
// step-read files, those `readByStepsOnly` names and it does not, the green's own inputs in neither.
function findListedFiles({ root, commands, matches, adapters }) {
  const files = adapters.workingFiles(root);
  const unread = files.filter((path) => isListedPath(path, commands.readByNothing, matches));
  const unreadPaths = new Set(unread);
  const stepRead = files.filter((path) => !unreadPaths.has(path) && isListedPath(path, commands.readByStepsOnly, matches));
  return { unread, stepRead };
}

// The line counting what the doc-test lists' check read.
const formatCountLine = (readCount, { unread, stepRead }) => `green: ${plural(readCount, "test file")} read for the ` +
  `${plural(unread.length, "file")} no step reads${stepRead.length ? ` and the ${plural(stepRead.length, "step-read file")}` : ""}`;

// The test files reaching a listed file only through a file they import, a test helper or code, where the project
// records its edges, as reader-tests follows them (reader-scan.mjs's readersThrough), one scan a list: { readers,
// said }, `readers` each { file, through, reaches, listKey }, `reaches` the listed file, `readByNothing`'s first, none
// of the test files `own` names, `said` the scans' lines for files over the cap. `scan`: { root, tests, byList,
// recordedEdges, adapters }.
function findReadersThrough({ root, tests, byList, recordedEdges, adapters }, own) {
  const { recorded, edges } = recordedEdges(root);
  const found = { readers: [], said: [] };
  if (!recorded) return found;
  const seen = new Set(own);
  for (const [listKey, changed] of [["readByNothing", byList.unread], ["readByStepsOnly", byList.stepRead]]) {
    if (!changed.length) continue;
    const scan = adapters.readersThrough({ root, tests, changed, edges });
    found.said.push(...scan.said);
    for (const { file, through, reaches } of scan.readers.filter((reader) => reader.through && !seen.has(reader.file))) {
      seen.add(file);
      found.readers.push({ file, through, reaches, listKey });
    }
  }
  return found;
}

// The line of a test in neither list, `reads` what it reads: red where the commands file declares `docTests`, else
// naming the key to add.
const formatUnlistedLine = (file, reads, isDeclared) => (isDeclared
  ? `green: red, ${shownName(file)} ${reads}, in neither docTests nor notDocTests`
  : `green: ${shownName(file)} ${reads}; add \`docTests\` naming it, or \`notDocTests\` when it reads none`);

// The doc-test lists' check of a full green: each test file of the tree (makeTestFileMatcher's) whose own text names the
// path of a file `readByNothing` or `readByStepsOnly` lists, by the reader scan on paths alone, or that reaches one
// through a file it imports (findReadersThrough), is among `named` (readDocTestLists'). Where the tree holds a listed
// file, says how many test files it read, then a line for each test in neither list (formatUnlistedLine), naming the
// listed path, the list holding it and the file it comes through. `run`: { root, commands, named, matches, recordedEdges,
// adapters }. Whether the green goes on.
export function docTestListsPass({ root, commands, named, matches, recordedEdges, adapters }, say) {
  const byList = findListedFiles({ root, commands, matches, adapters });
  const listed = [...byList.unread, ...byList.stepRead];
  if (!listed.length) return true;
  const tests = adapters.listWorktreeTests({ root, isTest: adapters.makeTestFileMatcher(commands, matches) });
  const scan = adapters.readerScan({ root, tests, changed: listed, byNames: false, readsComments: true });
  const through = findReadersThrough({ root, tests, byList, recordedEdges, adapters }, scan.readers.map((r) => r.file));
  for (const line of new Set([...scan.said, ...through.said])) say(`green: ${line}`);
  say(formatCountLine(scan.read, byList));
  const isDeclared = declaresDocTests(commands);
  const unlisted = describeReaders(scan.readers, through.readers, byList).filter((reader) => !named.has(reader.file));
  for (const { file, reads } of unlisted) say(formatUnlistedLine(file, reads, isDeclared));
  return !isDeclared || !unlisted.length;
}

// Each reader with what it reads in words: { file, reads }, the scan's readers `naming` a listed path (readerScan's) by
// the path it names and its list, then the `reaching` (findReadersThrough's) by the listed file they reach, its list
// and the file they come through.
function describeReaders(naming, reaching, { stepRead }) {
  const stepReadPaths = new Set(stepRead);
  const listOf = (path) => (stepReadPaths.has(path) ? "readByStepsOnly" : "readByNothing");
  return [
    ...naming.map(({ file, reads }) => ({ file, reads: `names ${shownName(reads[0])}, which ${listOf(reads[0])} lists` })),
    ...reaching.map(({ file, through, reaches, listKey }) =>
      ({ file, reads: `reaches ${shownName(reaches)}, which ${listKey} lists, through ${shownName(through)}` })),
  ];
}

// The doc tests `files` run as the `{tests}` step runs its files (test-run.mjs), none named running nothing. `run`:
// { tests, files, adapters }, `tests` setUpTests's. A promise of { passes, failed }, runTestsStep's.
const runDocTests = ({ tests, files, adapters }, say) =>
  (files.length ? adapters.runTestsStep(tests, say, files) : Promise.resolve({ passes: true, failed: [] }));

// The first line of a green on a tree near a stamped one: the tree, the green tree `near`, the files `differing` it
// differs from it in, then `runs`, what runs. `run`: runDocTestsAlone's.
const formatNearLine = ({ tree, near, adapters }, differing, runs) =>
  `green: this tree (${adapters.shortHash(tree)}) differs from the green tree ${adapters.shortHash(near)} only in ` +
  `${differing}; ${runs}`;

// A tree differing from the green tree `near` only in files no step reads: its doc tests alone run (runDocTests).
// `run`: { tests, files, tree, near, adapters }. A promise of { passes, failed }, runTestsStep's.
export function runDocTestsAlone(run, say) {
  say(formatNearLine(run, "files no step reads", `${plural(run.files.length, "doc test")} run, no other step`));
  return runDocTests(run, say);
}

// The stepped mode: a tree differing from the green tree `near` only in files of `readByNothing` and `readByStepsOnly`,
// a step-read file among them, runs every step but `{tests}` by `runSteps`, then, when they pass, its doc tests
// (runDocTests). `run`: runDocTestsAlone's and `runSteps(say)`, the entry's run of those steps, a promise of null when
// they passed, else the red run. A promise of { passes, failed, red }: runTestsStep's, or `red` the steps' red run.
export async function runSteppedMode({ runSteps, ...run }, say) {
  say(formatNearLine(run, "step-read files and files no step reads",
    `every step but the tests runs, then ${plural(run.files.length, "doc test")}`));
  const red = await runSteps(say);
  return red ? { passes: false, failed: [], red } : runDocTests(run, say);
}
