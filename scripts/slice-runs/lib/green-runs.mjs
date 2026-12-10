// @level infrastructure
// Roadkeeper — one run's greens from its transcript's entries in the slice window: each a call whose shell command line
// runs green.mjs, ended as command-runs.mjs ends a call; its slowest test files from its own result. A call whose
// --root names a path under a `.run/` folder is a shape run (GLOSSARY.md), and one exiting 2 with green's "leave out"
// line was refused for its options: both are listed apart, never the slice's greens. A green run through a script file
// is not chased.

import { findSlowestPrinted } from "../../_slowest-lines.mjs";
import { findCommandRuns } from "./command-runs.mjs";
import { findOptionValues } from "./find-option-values.mjs";

// node running a script named green.mjs, at a command's start: the command's own, or after a chain's `&&`, `;`, `|`
// or `(`; a command only naming the file (a grep, a Read) runs none
const RUNS_GREEN = /(?:^|[;&|(])\s*node(?:\.exe)?\s+["']?(?:[^\s"';&|()]*[\\/])?green\.mjs["']?(?=$|[\s;&|)])/;

const UNDER_RUN_FOLDER = /(?:^|[\\/])\.run[\\/]/; // a path holding a `.run` folder with something under it

const LEAVE_OUT = /^green: leave out /m; // the line green prints when it refuses an option it does not take

const USAGE_EXIT = "exit 2"; // the outcome of a green refused with nothing run

const SHAPE_RUN = "shape run"; // what a green on a scratch project under .run/ is listed as
const REFUSED_OPTIONS = "refused for its options"; // what a green refused for its options is listed as

// whether a command runs the green
const isGreenCommand = (command) => RUNS_GREEN.test(command);

// whether a command's --root names a path under a .run/ folder
function isShapeRun(command) {
  const [root] = findOptionValues(command, "--root");
  return root !== undefined && UNDER_RUN_FOLDER.test(root);
}

// why a green call, by its command, its outcome and its result's text, is listed apart from the greens, or null for a
// green
function findApartReason(command, outcome, printed) {
  if (isShapeRun(command)) return SHAPE_RUN;
  const isUsageRefusal = outcome === USAGE_EXIT && printed !== null && LEAVE_OUT.test(printed);
  return isUsageRefusal ? REFUSED_OPTIONS : null;
}

// The green calls of a run whose `entries` (read-entry-facts.mjs's facts, in the file's order) fall in the window, in
// the order they were called: each { started, seconds, outcome, slowest, outputFile, apart }, seconds and outcome null
// when no end is seen, slowest findSlowestPrinted's lines from its result, none for a notification's end, outputFile the
// file its notification names, else null, apart "shape run" or "refused for its options" for a call listed apart from
// the greens, else null.
export const findGreens = (entries) => findCommandRuns(entries, isGreenCommand).map(({ command, printed, ...green }) =>
  ({ ...green, slowest: printed === null ? [] : findSlowestPrinted(printed), apart: findApartReason(command, green.outcome, printed) }));
