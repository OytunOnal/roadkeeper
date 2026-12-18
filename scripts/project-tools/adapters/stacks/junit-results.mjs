// @level infrastructure
// Roadkeeper — a run's JUnit results file, the one `{out}` named, read as a plain file under its cap and scanned
// (junit.mjs): each testcase with its `file` made relative to the tree the run ran in, as it is written when it lies
// elsewhere, "" for none; and a testcase made a case once its stack has placed it. The stacks that read JUnit share it;
// the C# adapter shares its cap and its making of a case.

import { isAbsolute } from "node:path";
import { pathFrom, readPlainFile } from "../../../_files.mjs";
import { toSlashes } from "../../../_text.mjs";
import { junitCases } from "./junit.mjs";

export const RESULTS_CAP = 64 * 1024 * 1024; // bytes of a results file read: thousands of cases, each failure's stack with them

// A testcase's `file` relative to the tree at `root`, or as it is written when it lies elsewhere; "" for none.
function makeTreeRelative(root, file) {
  if (!file || !isAbsolute(file)) return toSlashes(file);
  return pathFrom(root, file) ?? toSlashes(file);
}

// The testcases of the JUnit file at `results` a run in the tree at `root` wrote, each { suites, name, classname, file,
// time, outcome, detail, text, skipReason }, its file from the tree's root; none when it wrote none.
export function readResultsCases({ root, results }) {
  const text = readPlainFile(results, RESULTS_CAP);
  if (text === null) return [];
  return junitCases(text).map((raw) => ({ ...raw, file: makeTreeRelative(root, raw.file) }));
}

// A testcase as a case of its run, in the file and by the id its stack read: { file, id, name, time, outcome, detail,
// text, skipReason }, its name its id, `time` its seconds or null.
export const caseFromTestcase = (raw, file, id) => ({ file, id, name: id, time: raw.time, outcome: raw.outcome,
  detail: raw.detail, text: raw.text, skipReason: raw.skipReason });
