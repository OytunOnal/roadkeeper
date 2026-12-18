// @level infrastructure
// Roadkeeper — the C# adapter: every test file in one `dotnet test`; `{out}` names a results folder
// (`--results-directory {out}`), and its cases are read from every TRX file in it (trx.mjs), one for each test project
// the run ran, each a plain file under RESULTS_CAP with no link on the way from the folder, at most RESULTS_FILES_MAX. A
// run's files are written at `{files}` as one `--filter` value: each class the files declare (scripts/csharp-source),
// by its methods and its nested classes, joined by "|", a file declaring none adding a term that matches nothing; a
// sweep run's kept cases at `{case}` as one value, each case's class and method, its <TestMethod>'s `className` and
// `name`: NUnit names a data row's method with its arguments, so its row is kept alone, while xUnit and MSTest name the
// method bare, so their row is kept with its method's other rows. A case's file is the run's file declaring its class,
// a nested `Outer+Inner` by its outer class; else none. Its id is its class past the namespace, then its testName with
// its full class name's prefix taken off when it carries one (xUnit's does); with no file, its whole class. A test file
// is read for its classes only as a plain file inside the tree with no link on the way, under SOURCE_CAP; one that is
// not declares nothing. A test sweep's run adds coverlet's collector, which .NET's test templates ship, writing its
// Cobertura file under the run's results folder. No install is shared: NuGet's own cache serves every worktree. The
// check at write reads MSBuild's lines `path(line,col): severity CODE: message [project]`, which `dotnet format
// --verify-no-changes` prints, about the written file, its path printed from the root or absolute.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readPlainFileInside } from "../../../_files.mjs";
import { toSlashes } from "../../../_text.mjs";
import { listDeclaredClasses } from "../../../csharp-source/csharp-source.mjs";
import { RESULTS_CAP, caseFromTestcase } from "./junit-results.mjs";
import { buildLintRead, isSamePath, isUnusedName, matchOutputLines } from "./lint-message.mjs";
import { readTrxResults } from "./trx.mjs";

const SOURCE_CAP = 4 * 1024 * 1024; // bytes of a test file read for its classes: far past a hand-written source file
const RESULTS_FILES_MAX = 256; // TRX files read from one run's folder, one a test project: far past a solution's
const MATCHES_NOTHING = "FullyQualifiedName=."; // a filter term no test's name equals: a name never is a lone dot
const FILTER_SPECIAL = /[\\()&|=!~]/g; // the characters `dotnet test`'s filter reads in a value, each escaped by "\"
// the arguments adding coverlet's collector to a run, which writes under the run's `--results-directory`
const COLLECTOR_ARGUMENTS = ["--collect", "XPlat Code Coverage"];

// A declared class's full name: its namespace and its name joined by ".", its name alone outside any namespace.
const joinFullName = ({ namespace, name }) => (namespace ? `${namespace}.${name}` : name);

// The classes the test file `file` declares in the tree at `root`; none when it cannot be read.
function listFileClasses(root, file) {
  const text = readPlainFileInside(root, join(root, file), SOURCE_CAP);
  return text === null ? [] : listDeclaredClasses(text);
}

// The one argument `{files}` becomes for a run of `files` in the tree at `root`: a filter of their classes.
function writeFiles({ root, files }) {
  const perFile = files.map((file) => listFileClasses(root, file));
  const terms = perFile.flat().flatMap((c) => [`FullyQualifiedName~${joinFullName(c)}.`, `FullyQualifiedName~${joinFullName(c)}+`]);
  if (perFile.some((classes) => !classes.length)) terms.push(MATCHES_NOTHING);
  return [[...new Set(terms)].join("|")];
}

// The one value `{case}` takes for a run keeping the cases `keep`, each as readRunCases read it: a filter of their
// methods' full names, its own characters escaped; a term matching nothing when none is kept.
function writeCases({ keep }) {
  const terms = keep.map((c) => `FullyQualifiedName=${c.methodFullName.replace(FILTER_SPECIAL, "\\$&")}`);
  return [terms.length ? [...new Set(terms)].join("|") : MATCHES_NOTHING];
}

// Each class `files` declare in the tree at `root`, by its full name, to { file, namespace }: the first file declaring it.
function placeClasses(root, files) {
  const placed = new Map();
  for (const file of files) {
    for (const declared of listFileClasses(root, file)) {
      if (!placed.has(joinFullName(declared))) placed.set(joinFullName(declared), { file, namespace: declared.namespace });
    }
  }
  return placed;
}

// A TRX result as a case, placed in the file declaring its outer class (`placed`, placeClasses'), with
// `methodFullName`, the name a kept-case filter names it by.
function readCase(result, placed) {
  const { className, methodName, testName } = result;
  const placement = placed.get(className.split("+")[0]);
  const shortClass = placement?.namespace ? className.slice(placement.namespace.length + 1) : className;
  const shortName = testName.startsWith(`${className}.`) ? testName.slice(className.length + 1) : testName;
  const testCase = caseFromTestcase(result, placement?.file ?? "", shortClass ? `${shortClass}.${shortName}` : shortName);
  return { ...testCase, methodFullName: `${className}.${methodName}` };
}

// The TRX files' texts in the results folder `folder`, by name; none when it cannot be listed.
function readResultsTexts(folder) {
  let names;
  try { names = readdirSync(folder, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith(".trx")).map((e) => e.name); }
  catch { return []; }
  return names.sort().slice(0, RESULTS_FILES_MAX).map((name) => readPlainFileInside(folder, join(folder, name), RESULTS_CAP))
    .filter((text) => text !== null);
}

// The cases of a run given `files` in the tree at `root`, read from the TRX files in its results folder `results`: none
// when it wrote none.
function readRunCases({ root, files, results }) {
  const texts = readResultsTexts(results);
  if (!texts.length) return [];
  const placed = placeClasses(root, files);
  return texts.flatMap((text) => readTrxResults(text).map((result) => readCase(result, placed)));
}

// MSBuild's line, as `dotnet format` prints it: `path(line,col): severity CODE: message [project]`, the position one
// to four numbers
const MSBUILD_LINE = /^(.+?)\((\d+)(?:,\d+){0,3}\): (?:error|warning|info) ([^\s:]+): /;

// Whether a path MSBuild printed is the written file's: the same path from the root, or an absolute one ending in it.
const isWrittenFile = (printed, file) => isSamePath(printed, file) || toSlashes(printed).endsWith(`/${file}`);

// The breaches a `dotnet format --verify-no-changes` run printed about `file` as MSBuild's lines, each { line, rule,
// numbers: null }, its unused names aside; lines about other files, and its other lines, dropped: { breaches }.
// { cause: "failed" } when the run failed with no line about the file: its failure said something else (no project
// found, a build that could not load).
function readFormatBreaches({ file, output, passed }) {
  const found = matchOutputLines(output, MSBUILD_LINE).filter((said) => isWrittenFile(said[1], file))
    .map(([, , line, rule]) => ({ line: Number(line), rule, numbers: null }));
  const breaches = found.filter((b) => !isUnusedName(b.rule));
  return buildLintRead({ breaches, cause: null, found: found.length, passed });
}

export const csharp = {
  install: null,
  tests: ["**/*Tests.cs"], // .NET's usual name for a test class's file
  filesPerRun: Infinity,
  cases: readRunCases,
  breaches: readFormatBreaches,
  writeFiles,
  writeCases,
  collectorArguments: COLLECTOR_ARGUMENTS,
  sharesBuildOutput: true, // each `dotnet test` builds the projects into their bin/ and obj/ first
};
