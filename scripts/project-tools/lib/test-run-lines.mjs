// @level presentation
// Roadkeeper — the green's `{tests}` step's own lines (test-run.mjs): its total line, and its slowest test files with
// what their seconds are, in the shape _slowest-files-report.mjs states.

import { HEADING, TESTS_LABEL, UNTIMED } from "../../_slowest-files-report.mjs";
import { plural } from "../../_text.mjs";

const NOT_GIVEN = `${HEADING}: times not given`; // said when no file has a time
const OWN_SAID = "each its run's seconds"; // the slowest files' seconds, each a run's own
const SUMMED_SAID = "each its cases' times summed, a file's load time left out"; // each its cases' times summed
// some a run's own, some its cases' times summed
const MIXED_SAID = "each its run's seconds when it ran alone, else its cases' times summed, a file's load time left out";

// How the `{tests}` step's cases ended, in words: "all passed", else how many of the failed cases (`failed`, each
// { outcome }, the unknown among them) failed, how many are unknown and how many test files (`noCaseFileCount`) read no
// case; "no case ran" when there was none to count.
function sayHowCasesEnded({ cases, failed, noCaseFileCount }) {
  const unknown = failed.filter((c) => c.outcome === "UNKNOWN").length;
  const failedOnly = failed.length - unknown;
  const parts = [failedOnly && `${failedOnly} failed`, unknown && `${unknown} unknown`,
    noCaseFileCount && `${plural(noCaseFileCount, "file")} read no case`];
  const said = parts.filter(Boolean).join(", ");
  if (said) return said;
  return cases.length ? "all passed" : "no case ran";
}

// The total line of the green's `{tests}` step: its cases, its files, how they ended (sayHowCasesEnded, `failed` the
// cases that neither passed nor skipped), and its seconds.
export const totalLine = ({ cases, files, failed, noCaseFileCount, seconds }) =>
  `${TESTS_LABEL}: ${plural(cases.length, "case")} in ${plural(files.length, "file")}, ` +
  `${sayHowCasesEnded({ cases, failed, noCaseFileCount })} (${seconds.toFixed(1)} s)`;

// The lines naming each test file of a run that read cases but none from it: its path, then "no case read" under it.
export const listNoCaseLines = (files) => files.flatMap((file) => [file, "  no case read"]);

// What the files' seconds (each { file, seconds, summed }) are: each a run's own, each its cases' times summed, or some
// of each.
function describeSeconds(timed) {
  if (!timed.some((t) => t.summed)) return OWN_SAID;
  return timed.some((t) => !t.summed) ? MIXED_SAID : SUMMED_SAID;
}

// The lines naming the slowest test files: with `slowest` empty, one saying the times are not given; else the heading
// saying how their seconds were found (`how`), each of `slowest` ({ file, seconds }) with its seconds, then one
// counting the `untimed` files, when any.
function formatSlowestLines({ how, slowest, untimed }) {
  if (!slowest.length) return [NOT_GIVEN];
  const untimedLine = untimed ? [`${UNTIMED}${plural(untimed, "file")}`] : [];
  return [`${HEADING}, ${how}:`, ...slowest.map(({ file, seconds }) => `  ${seconds.toFixed(3)} s  ${file}`), ...untimedLine];
}

// The lines naming the slowest test files, each with its seconds (formatSlowestLines): `timed` every file timed, each
// { file, seconds, summed }, `slowest` those named, slowest first, `untimed` how many files no time was read for.
export const slowestLines = ({ timed, slowest, untimed }) =>
  formatSlowestLines({ how: describeSeconds(timed), slowest, untimed });
