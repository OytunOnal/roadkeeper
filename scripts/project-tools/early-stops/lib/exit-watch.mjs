// @level infrastructure
// Roadkeeper — the exit watch, loaded by Node into each Node process of a test run Roadkeeper starts, through the
// `--import` early-stops.mjs adds to NODE_OPTIONS; nothing imports it. It wraps process.exit: a call appends one JSON
// line to the record file EXIT_RECORD names (the file the process runs, the exit code, the caller's stack frames),
// then exits as before; a record it cannot write is said on stderr. With no record file named it changes nothing.

import { appendFileSync } from "node:fs";
import { EXIT_RECORD, FRAME_SHOWN } from "./exit-record.mjs";

const FRAMES_KEPT = 30;   // frames recorded: deep enough to pass a CLI's own calls down to the test file's line

// The stack frames of process.exit's caller, outermost last, each trimmed and cut.
function readCallerFrames() {
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = FRAMES_KEPT + 2;
  const stack = new Error().stack ?? "";
  Error.stackTraceLimit = limit;
  return stack.split("\n").slice(2).map((frame) => frame.trim().slice(0, FRAME_SHOWN));
}

const record = process.env[EXIT_RECORD];
if (record) {
  const realExit = process.exit.bind(process);
  process.exit = (code) => {
    const call = { argv1: process.argv[1] ?? null, code: Number(code ?? process.exitCode ?? 0), frames: readCallerFrames() };
    try { appendFileSync(record, `${JSON.stringify(call)}\n`); } catch (e) {
      process.stderr.write(`roadkeeper: the exit watch could not write its record (${e.code ?? "an error"}); this process.exit call is not recorded\n`);
    }
    return realExit(code);
  };
}
