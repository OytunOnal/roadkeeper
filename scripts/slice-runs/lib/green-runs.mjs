// @level infrastructure
// Roadkeeper — one run's greens from its transcript's entries in the slice window: each a shell call one of whose
// simple commands, read in its tool's shell (read-call-commands.mjs), is node running a script named green.mjs, ended
// as command-runs.mjs ends a call; its slowest test files from its own result. A green whose --root names a path under a
// `.run/` folder is a shape run (GLOSSARY.md), one exiting 2 with green's "leave out" line was refused for its options,
// and one run with --without-tests ran no tests: each is listed apart, never the slice's greens. A green run through a
// script file is not chased.

import { readNodeScript } from "../../_program-options.mjs";
import { programName, splitWords } from "../../_shell.mjs";
import { findCommandRuns } from "./command-runs.mjs";
import { findSlowestPrinted } from "./green-output.mjs";
import { readCallCommands } from "./read-call-commands.mjs";

const GREEN = "green.mjs"; // the green's script, by its name
const ROOT = "--root"; // green's option naming the tree it runs on
const WITHOUT_TESTS = "--without-tests"; // green's option running every step but the tests
const GREEN_VALUED = new Set([ROOT]); // green's options whose value is the next word

const UNDER_RUN_FOLDER = /(?:^|[\\/])\.run[\\/]/; // a path holding a `.run` folder with something under it

const LEAVE_OUT = /^green: leave out /m; // the line green prints when it refuses an option it does not take

const USAGE_EXIT = "exit 2"; // the outcome of a green refused with nothing run

const SHAPE_RUN = "shape run"; // what a green on a scratch project under .run/ is listed as
const REFUSED_OPTIONS = "refused for its options"; // what a green refused for its options is listed as
const NO_TESTS = "without tests"; // what a green run with --without-tests is listed as

// the options of the first green a shell call ({ command, shell }) runs, each [name, value] (splitWords'); null when
// it runs none
function findGreenOptions(call) {
  for (const { words } of readCallCommands(call)) {
    const node = readNodeScript(words);
    if (node !== null && programName(node.script) === GREEN) return splitWords(node.args, GREEN_VALUED).options;
  }
  return null;
}

// whether a green's options give --root a path under a .run/ folder
function isShapeRun(options) {
  const root = options.find(([name]) => name === ROOT);
  return root !== undefined && UNDER_RUN_FOLDER.test(root[1]);
}

// why a green, by its options, its outcome and its result's text, is listed apart from the greens, or null for a
// green
function findApartReason(options, outcome, printed) {
  if (isShapeRun(options)) return SHAPE_RUN;
  const isUsageRefusal = outcome === USAGE_EXIT && printed !== null && LEAVE_OUT.test(printed);
  if (isUsageRefusal) return REFUSED_OPTIONS;
  return options.some(([name]) => name === WITHOUT_TESTS) ? NO_TESTS : null;
}

// The green calls of a run whose `entries` (read-entry-facts.mjs's facts, in the file's order) fall in the window, in
// the order they were called: each { started, seconds, outcome, slowest, outputFile, apart }, seconds and outcome null
// when no end is seen, slowest findSlowestPrinted's lines from its result, none for a notification's end, outputFile the
// file its notification names, else null, apart "shape run", "refused for its options" or "without tests" for a call
// listed apart from the greens, else null.
export const findGreens = (entries) => findCommandRuns(entries, findGreenOptions)
  .map(({ picked, printed, ...green }) => ({ ...green, slowest: printed === null ? [] : findSlowestPrinted(printed),
    apart: findApartReason(picked, green.outcome, printed) }));
