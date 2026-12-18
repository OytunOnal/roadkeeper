// @level infrastructure
// Roadkeeper — a green's printed output read for its slowest test files, in the shape _slowest-files-report.mjs
// states: from a call's result, or from a background green's output file, the one its task notification names:
// read-only, a plain file under the OS temp folder with no link on the way from it, under a cap, named as Claude Code
// names it (`….output`).

import { tmpdir } from "node:os";
import { isAbsolute } from "node:path";
import { FILE_FORM, HEADING, LABEL_LENGTH, SLOWEST_MAX, UNTIMED } from "../../_slowest-files-report.mjs";
import { noLinkOnTheWay, readPlainFile, realPath } from "../../_files.mjs";

const FILE_LINE = new RegExp(`^ {2}${FILE_FORM}$`); // a file with its seconds, under the heading, as printed
const OUTPUT_CAP = 16 * 1024 * 1024; // bytes of an output file read: a green prints a few KB
const OUTPUT_ENDING = ".output"; // how Claude Code names a background command's output file

const NOT_FOUND = ["times not found"]; // said for an output file gone, outside the temp folder, a link, or over the cap

// Whether `path` names an output file the read may open: absolute, `….output`, under the OS temp folder's real path
// with no link on the way from it.
const isOutputFile = (path) => isAbsolute(path) && path.endsWith(OUTPUT_ENDING) && noLinkOnTheWay(realPath(tmpdir()), path);

// A file's line the green printed under the heading: { seconds, file }, or null for any other line.
function readSlowestFile(line) {
  const read = FILE_LINE.exec(line);
  return read ? { seconds: Number(read[1]), file: read[2] } : null;
}

// What a green printed (`text`) naming its slowest test files: the heading without its step's label, each file
// ({ seconds, file }) and the line counting files with no times, without its label; or the line saying times are not
// given. None when it printed none.
export function findSlowestPrinted(text) {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((line) => line.startsWith(HEADING));
  if (at < 0) return [];
  const next = lines.slice(at + 1, at + 1 + SLOWEST_MAX).map(readSlowestFile);
  const notFile = next.indexOf(null);
  const files = next.slice(0, notFile < 0 ? next.length : notFile);
  const after = lines[at + 1 + files.length] || "";
  const untimed = after.startsWith(UNTIMED) ? [after.slice(LABEL_LENGTH)] : [];
  return [lines[at].slice(LABEL_LENGTH), ...files, ...untimed];
}

// The green's slowest test files from its output file at `path` (findSlowestPrinted's lines), none when it printed none,
// or a line saying the times were not found when the file cannot be read.
export function readSlowestInOutputFile(path) {
  const text = isOutputFile(path) ? readPlainFile(path, OUTPUT_CAP) : null;
  return text === null ? NOT_FOUND : findSlowestPrinted(text);
}
