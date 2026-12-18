// @level infrastructure
// Roadkeeper — one run's test runs from its transcript's entries in the slice window: each a shell call one of whose
// simple commands, read in its tool's shell (read-call-commands.mjs), runs the project's tests, ended as
// command-runs.mjs ends a call. A simple command runs them when node runs reader-tests.mjs with --run, red-before.mjs
// or same-cases.mjs, or when the program the project's commands file runs its tests with runs a test file by name.

import { readNodeScript, readProgram } from "../../_program-options.mjs";
import { programName } from "../../_shell.mjs";
import { toSlashesWithoutLeadingDots } from "../../_text.mjs";
import { findCommandRuns } from "./command-runs.mjs";
import { readCallCommands } from "./read-call-commands.mjs";

const TOOLS = new Set(["red-before.mjs", "same-cases.mjs"]); // the tools that run tests whenever they run
const READER_TESTS = "reader-tests.mjs"; // the tool that runs tests only with --run
const RUN = "--run"; // reader-tests' option to run the tests it lists

// whether a simple command's words run a tool that runs tests
function runsTestTool(words) {
  const node = readNodeScript(words);
  const script = node === null ? "" : programName(node.script);
  return TOOLS.has(script) || (script === READER_TESTS && node.args.includes(RUN));
}

// whether a simple command's words run a test file by name: the program, then, past its options, a test file
function runsTestFile(words, { program, isTestFile }) {
  const { name, args } = readProgram(words);
  const isProgram = program !== null && name.replace(/\.exe$/, "") === program;
  const named = args.find((word) => !word.startsWith("-"));
  return isProgram && named !== undefined && isTestFile(toSlashesWithoutLeadingDots(named));
}

// Whether a shell call (`call`, { command, shell }) runs the project's tests, `testCommand` ({ program, isTestFile })
// the program its commands file runs its tests with, null for none, and whether a path from the root is one of its
// test files.
const runsTests = (call, testCommand) => readCallCommands(call)
  .some(({ words }) => runsTestTool(words) || runsTestFile(words, testCommand));

// The test runs of a run whose `entries` (read-entry-facts.mjs's facts, in the file's order) fall in the window, in the
// order they were called: each { started, seconds, outcome }, seconds and outcome null when no end is seen.
export const findTestRuns = (entries, testCommand) => findCommandRuns(entries,
  (call) => (runsTests(call, testCommand) ? call : null)).map(({ started, seconds, outcome }) => ({ started, seconds, outcome }));
