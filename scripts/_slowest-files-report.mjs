// @level domain
// Roadkeeper — the green's slowest-files report as a contract: its label, its count and its lines' shape, printed by
// the `{tests}` step (scripts/project-tools/lib/test-run-lines.mjs) and read back from a green's output by the retro's
// count (scripts/slice-runs/lib/green-output.mjs).

export const TESTS_LABEL = "tests"; // the green's `{tests}` step's lines start with it
export const LABEL_LENGTH = `${TESTS_LABEL}: `.length; // characters of a line's label and its separator
export const SLOWEST_MAX = 5; // test files the `{tests}` step names as its slowest
export const HEADING = `${TESTS_LABEL}: slowest test files`; // the heading's opening, or the line saying times are not given
export const UNTIMED = `${TESTS_LABEL}: times not given: `; // the count of files with no times, after the files
export const FILE_FORM = String.raw`(\d{1,9}\.\d{3}) s {2}(\S.*)`; // a file's line: its seconds, two spaces, its path
