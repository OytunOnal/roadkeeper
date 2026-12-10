// @level infrastructure
// Roadkeeper — the plan's reading from Claude Code's status line input, STATUS_FILE in its config folder, which the
// user's status line script saves whole. Reads, read-only, only that file, a plain file of at most STATUS_CAP bytes, no
// link, directly in the config folder; it is data: its JSON is checked against the plan reading's fields
// (run-record.mjs's readPlanReading), and anything else is no reading.

import { join } from "node:path";
import { findClaudeConfigFolder } from "../../_claude-config-folder.mjs";
import { readPlainFile, readPlainFileStats } from "../../_files.mjs";
import { readPlanReading } from "./run-record.mjs";

const STATUS_FILE = "statusline-input.json"; // the status line's input, as the README's status line line saves it
const STATUS_CAP = 256 * 1024; // bytes of the status line's input read: Claude Code's are a few KB

// The status line input's JSON, or null when it is none.
const parseJson = (text) => { try { return JSON.parse(text); } catch { return null; } };

// When the plain file at `path` was last written, in milliseconds; null when nothing, a link or no file lies there.
function readLastWrittenPlain(path) {
  try { return readPlainFileStats(path)?.mtimeMs ?? null; } catch { return null; }
}

// The plan reading in the status line's input, its config folder read from `env`: { reading, written }, `written` when
// the file was last written, in milliseconds; or { notRead }, the words saying why there is none.
export function readPlanFromStatusLine(env) {
  const path = join(findClaudeConfigFolder(env), STATUS_FILE);
  const written = readLastWrittenPlain(path);
  const text = written === null ? null : readPlainFile(path, STATUS_CAP);
  if (text === null) return { notRead: `${path} is no plain file of at most ${STATUS_CAP / 1024} KB` };
  const reading = readPlanReading(parseJson(text)?.rate_limits);
  if (reading === null) return { notRead: `${path} holds no rate_limits with a seven_day window, a used_percentage from 0 to 100 and a resets_at` };
  return { reading, written };
}
