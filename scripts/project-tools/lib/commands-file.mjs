// @level infrastructure
// Roadkeeper — a project's commands file, docs/roadkeeper/commands.json, read and its shape checked (commands-fields.mjs).
// Reads it only as a plain file under its cap, in a plain docs/roadkeeper folder, with no link on the way. Refuses, each
// with a fixed line opening with the step that fixes it, naming the file: a project with no such folder, a file
// missing, a link or over the cap, text that is not a JSON object, a field commands-fields.mjs refuses, a stack the
// adapters do not know among them. `install` and `filesPerRun` left out are the stack's adapter's.

import { join } from "node:path";
import { readPlainFile, recordsDir } from "../../_files.mjs";
import { STACKS, adapterOf } from "../adapters/adapters.mjs";
import { COMMANDS_FILE, brokenField, keptFields } from "./commands-fields.mjs";
import { isObject } from "./json-shapes.mjs";

const CAP = 64 * 1024;          // bytes: a few dozen commands, each a short argument list

// The line refusing a root with no plain docs/roadkeeper folder: every tool asking for a Roadkeeper project says it.
export const NOT_A_PROJECT = "make docs/roadkeeper a plain folder at the repository's root, or run this in a Roadkeeper "
  + "project: docs/roadkeeper is missing or a link";

// { commands } with `readByNothing`, `install` and `filesPerRun` defaulted, or { refused }, the line saying why the
// project at `root` has none.
export function readCommands(root) {
  if (!recordsDir(root)) return { refused: NOT_A_PROJECT };
  const text = readPlainFile(join(root, ...COMMANDS_FILE.split("/")), CAP);
  if (text === null) return { refused: `make ${COMMANDS_FILE} a plain file of at most ${CAP / 1024} KB: it is missing, a link, or over that cap` };
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  if (!isObject(parsed)) return { refused: `make ${COMMANDS_FILE} one JSON object: its text is not one` };
  const broken = brokenField(parsed, STACKS);
  if (broken) return { refused: broken };
  const commands = keptFields(parsed);
  const stack = adapterOf(commands.stack);
  commands.install ??= stack.install;
  commands.filesPerRun ??= stack.filesPerRun;
  return { commands };
}
