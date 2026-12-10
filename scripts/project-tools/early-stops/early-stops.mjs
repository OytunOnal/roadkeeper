// @level infrastructure
// Roadkeeper — a test file's run stopped early by process.exit: the exit watch (lib/exit-watch.mjs) loaded into a run's
// Node processes beside the project's own NODE_OPTIONS, and its record file read back. A process running a test file
// of the run that called process.exit stopped that file early; a call from any other process (a CLI a case starts) is
// no stop. The record is outside text: read up to RECORD_READ bytes, each line validated, a frame longer than the
// watch writes (FRAME_SHOWN) dropped, never run; what is kept of it is the exit code, and a frame's path only once matched to a plain file inside the tree, with its line number. A
// record that is a link, no file or cannot be read is said, never read as no stop.

import { closeSync, lstatSync, openSync, readSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { pathFrom, readPlainFileStats } from "../../_files.mjs";
import { EXIT_RECORD, FRAME_SHOWN } from "./lib/exit-record.mjs";

const WATCH_OPTION = `--import=${new URL("./lib/exit-watch.mjs", import.meta.url).href}`; // NODE_OPTIONS' option loading the watch
const OPTIONS_VARIABLE = "NODE_OPTIONS"; // the variable Node reads its options from, the project's own kept
const RECORD_READ = 1024 * 1024; // bytes of a record file read: thousands of calls
const FRAMES_READ = 50;          // frames of a call read
const LINE_NUMBER = /^\d{1,9}$/; // a frame's line number as read
// a stack frame naming its function, `at name (place)`, its place in the parentheses after the first ` (`
const NAMED_FRAME = /^at .*? \((.+)\)$/;
// a frame's place, ending in `:line:column`; a frame naming no function is `at place`
const FRAME_PLACE = /^(.+):(\d+):\d+$/;

// The environment `env` with the exit watch loaded after the project's own NODE_OPTIONS, and `record` the file it
// writes its calls to: a new object.
export function addExitWatch(env, record) {
  const key = Object.keys(env).find((k) => k.toUpperCase() === OPTIONS_VARIABLE) ?? OPTIONS_VARIABLE;
  const own = env[key] ?? "";
  const watched = own.split(/\s+/).includes(WATCH_OPTION) ? own : `${own} ${WATCH_OPTION}`.trim();
  return Object.assign(Object.create(null), env, { [key]: watched, [EXIT_RECORD]: record });
}

// Why the record file cannot be read: a link or no file, or the error reading it.
class UnreadRecord extends Error {}

// The record file's text, its first RECORD_READ bytes; "" when nothing lies there. Throws UnreadRecord when it is a
// link or no file, or cannot be read.
function readRecord(record) {
  try {
    const stats = readPlainFileStats(record);
    if (!stats) throw new UnreadRecord("it is a link or no file");
    const fd = openSync(record, "r");
    try {
      const buffer = Buffer.alloc(Math.min(stats.size, RECORD_READ));
      return buffer.toString("utf8", 0, readSync(fd, buffer, 0, buffer.length, 0));
    } finally { closeSync(fd); }
  } catch (e) {
    if (e instanceof UnreadRecord) throw e;
    if (e.code === "ENOENT") return "";
    throw new UnreadRecord(e.code ?? "an error");
  }
}

const isCall = (call) => call !== null && typeof call === "object" && typeof call.argv1 === "string"
  && Number.isSafeInteger(call.code) && Array.isArray(call.frames);

// Whether a frame is one the exit watch writes: a string of at most FRAME_SHOWN characters.
const isWatchFrame = (frame) => typeof frame === "string" && frame.length <= FRAME_SHOWN;

// Each call the record holds, validated: { argv1, code, frames }, `frames` the watch's frames among its first
// FRAMES_READ.
function readRecordedCalls(record) {
  const calls = [];
  for (const line of readRecord(record).split("\n")) {
    let call = null;
    try { call = JSON.parse(line); } catch { continue; }
    if (isCall(call)) calls.push({ ...call, frames: call.frames.slice(0, FRAMES_READ).filter(isWatchFrame) });
  }
  return calls;
}

// A frame's place, `file:line:column`: the text in the parentheses of a frame naming its function (a path holding
// ` (` read whole, as the frame ends in `)`), else all after `at `; null for no frame.
function findPlaceText(frame) {
  if (!frame.startsWith("at ")) return null;
  return frame.endsWith(")") ? NAMED_FRAME.exec(frame)?.[1] ?? null : frame.slice("at ".length);
}

// A frame's place in the tree: { path, line }, `path` from the tree's root, a plain file inside it; else null.
function readFramePlace(tree, frame) {
  const found = FRAME_PLACE.exec(findPlaceText(frame) ?? "");
  if (!found || !LINE_NUMBER.test(found[2])) return null;
  let file = found[1];
  try { file = file.startsWith("file:") ? fileURLToPath(file) : file; } catch { return null; }
  const path = isAbsolute(file) ? pathFrom(tree, file) : null;
  if (!path) return null;
  try { return lstatSync(file).isFile() ? { path, line: Number(found[2]) } : null; } catch { return null; }
}

// The place a call names (stopOf's): the first frame in the test file `file`, else the first in the project's code
// outside its install and .run/.
function findNamedPlace({ tree, isInstalled }, file, frames) {
  const places = frames.map((f) => readFramePlace(tree, f)).filter(Boolean);
  const inTest = places.find((p) => p.path === file);
  if (inTest) return { testLine: inTest.line, callPlace: null };
  const call = places.find((p) => !p.path.startsWith(".run/") && !isInstalled(p.path));
  return { testLine: null, callPlace: call ?? null };
}

// The test files of a run's `group` stopped early by a process.exit its record file `record` holds: { stops,
// unreadRecord }, `stops` each file to its stop { file, code, testLine, callPlace }: `testLine` the test file's line the
// call ran under, else null; `callPlace` { path, line }, the call's own place in the project when no line of the test
// file is on its stack, else null; a file keeps its first call. `unreadRecord` the words saying the record could not be
// read, so whether any file stopped early is unknown, else null. `run`: { tree, isInstalled }, `isInstalled(path)`
// whether a path from the root lies in the project's install or a folder of installed packages.
export function findEarlyStops(run, group, record) {
  const stops = new Map();
  let calls = [];
  try { calls = readRecordedCalls(record); } catch (e) {
    if (!(e instanceof UnreadRecord)) throw e;
    return { stops, unreadRecord: `the exit watch's record of its run could not be read (${e.message}), so whether it stopped early is unknown` };
  }
  for (const call of calls) {
    const file = pathFrom(run.tree, call.argv1);
    const isNewStop = group.includes(file) && !stops.has(file);
    if (isNewStop) stops.set(file, { file, code: call.code, ...findNamedPlace(run, file, call.frames) });
  }
  return { stops, unreadRecord: null };
}
