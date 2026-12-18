// @level infrastructure
// Roadkeeper — the stack adapters, the project tools' seam: what a commands file's `stack` decides. An adapter says the
// defaults of the install folder by its path from a project's root (null: none), the test-file patterns and how many
// test files one run of `runTests` takes, each the commands file's when it names one, and how a run's cases are read by
// name: `cases({ root, files, output, results })`, the tree the run ran in, its files, its output and what `{out}`
// named, a results file (JS/TS, Python) or a results folder (C#), gives each case as { file, id, name, outcome, detail,
// text, skipReason }, its outcome PASS, FAIL or SKIP, its id naming it in its file, its name as a reader sees it, `text`
// its failure's text beside the detail, `skipReason` a skip's message; a stack may add fields its `writeCases` reads.
// JS/TS and Python read JUnit (stacks/junit-results.mjs): JS/TS Vitest's and Node's runner's (stacks/js-ts.mjs),
// Python pytest's and Roadkeeper's suites' (stacks/python.mjs); C# reads `dotnet test`'s TRX (stacks/csharp.mjs). It
// says how a run's command is written: `writeFiles({ root, files })`, the arguments `{files}` becomes for a run of
// `files` in the tree at `root`, and `writeCases({ keep })`, the values `{case}` takes for a run keeping the cases
// `keep`, each a case its `cases` read, each value its own copy of the argument holding it: JS/TS and Python each file
// and each case's id its own, C# one `--filter` value for each. For the test sweep, `collectorArguments` are the
// arguments a run adds for the stack's own coverage collector to write under the run's results folder: C#'s coverlet;
// null for JS/TS and Python, whose coverage the sweep's readers set variables for; and `sharesBuildOutput` whether each
// run builds into one output of the tree, so the sweep's runs go one at a time: C#.
// For the check at write, `breaches({ file, output, passed })`, the written file's path from the root, its `lintFile`
// run's output and whether the run exited 0, gives { breaches }, each { line, rule, numbers }, `numbers` [found, limit]
// or null, unused names left out; or { cause }, the name of why no breach is read: `failed`, the run did not pass and
// its output holds nothing the adapter reads (a JS/TS report with no error among them), `unread`, it passed with output
// the adapter cannot read; or a cause ESLint's own sentence names, the JS/TS and Python stacks reading it
// (stacks/lint-message.mjs), given beside the breaches when there are any: `over-counted`, a suppression record counts
// more breaches of a rule than the file has now, `eslint-stopped`, ESLint stopped on an error of its own before judging
// the file. JS/TS reads ESLint's JSON; Python, the lines `path:line:col: CODE message`; C#, `dotnet format`'s MSBuild
// lines `path(line,col): severity CODE: message [project]`.

import { csharp } from "./stacks/csharp.mjs";
import { jsTs } from "./stacks/js-ts.mjs";
import { python } from "./stacks/python.mjs";

// the fields the JS/TS and Python adapters share: a run's files and kept cases' ids written each its own argument, as
// their runners take them; no collector of the stack's own added, their coverage read through the variables the
// sweep's readers set; no build output shared
const JS_TS_AND_PYTHON_FIELDS = {
  writeFiles: ({ files }) => files, writeCases: ({ keep }) => keep.map((c) => c.id), collectorArguments: null, sharesBuildOutput: false };

// a stack's name in the commands file, its adapter
const ADAPTERS = new Map([["js-ts", { ...JS_TS_AND_PYTHON_FIELDS, ...jsTs }], ["python", { ...JS_TS_AND_PYTHON_FIELDS, ...python }],
  ["csharp", csharp]]);

// The causes `breaches` names, each by its name above: { failed, unread, overCounted, eslintStopped }.
export { CAUSES } from "./stacks/lint-message.mjs";

// The stacks a commands file may name.
export const STACKS = [...ADAPTERS.keys()];

// The adapter of a stack the commands file named.
export const adapterOf = (stack) => ADAPTERS.get(stack);
