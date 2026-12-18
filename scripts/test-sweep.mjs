#!/usr/bin/env node
// @level main
// Roadkeeper — the test sweep's cards' lines, for tidy-up's builders: `node <roadkeeper>/scripts/test-sweep.mjs
// [--root <path>] <cards file>`.
//
// Acts on the root of the worktree holding --root's folder, else the directory it is run in (scripts/_root-option.mjs).
// Reads the cards file, the test-readers' cards in the format --help prints (CARDS_FORMAT, written from
// scripts/test-sweep/lib/cards-file.mjs's fields, kinds and caps), and the commands file. Checks
// the cards against that format; runs every test file of the suite once whole by the commands file's `runTests`, side
// by side, then each test file a card names by its `runCases` without the cards' cases (scripts/project-tools/), each
// run under Node's coverage (NODE_V8_COVERAGE), which every node process the run starts writes, and Python's
// `coverage` from the Python the run starts, the project's own install: a `sitecustomize.py` first on PYTHONPATH starts
// it in every Python process, and, in a C# project, coverlet's collector, whose Cobertura file the run's
// `--collect "XPlat Code Coverage" --results-directory <folder>` writes there; names on each card the lines of the project's code only its cases reached in the whole
// suite, a line counted only when every character on it ran, the test files, the folders holding them, the install,
// installed packages and .run/ aside (scripts/test-sweep/). A card whose run's Python could not start `coverage` says its Python code was
// not read for coverage, and one whose C# run wrote no Cobertura file its C# code. A commands file with no `runCases` runs no test file: each card says it was not read for
// coverage, naming `runCases` to add.
// Writes under the root's .run/ only: the runs' data, removed once the lines are written or the sweep stops, and the
// cards' lines as JSON, .run/test-sweep/card-lines.json, its path printed: each card's number, test file, cases, its
// lines (each code file's lines only its cases reached, null when its code was not read) and what was not read, then
// each test file's lines only several of its cards together reached.
// A relative cards file is read from --root's folder, else the working directory.
// Refuses, each with a first line naming the fix, exit 1, no lines written: a cards file outside the root, behind a
// link, over 1 MB or off the format; a card naming a file no test pattern matches, no plain file in the project, a file
// behind a link or one whose path holds a part starting with `-`, or a case its file's run did not read; a linked lines
// or runs folder; a commands file whose `runCases` ran a case it was to leave out.
// Not measured: a Python process started with `-S`, `-I` or `-E`, which skips the start file, or ending through
// `os._exit`, which skips its write; a card whose Python ran only there may say no line only its cases reached. A
// usage slip prints a line naming it and the step, then the usage, exit 2; --help prints it and the format, exit 0.

import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { CARDS_FORMAT, writeSweepLines } from "./test-sweep/test-sweep.mjs";

const USAGE = "usage: node test-sweep.mjs [--root <path>] <cards file>"; // printed on --help and a usage slip
const say = (line) => { process.stdout.write(line + "\n"); };

// the usage slip's line in the arguments but --root's, naming the value and the step, or null
function findSlip(args) {
  const option = args.find((a) => a.startsWith("-"));
  if (option !== undefined) return `leave out ${shownName(option)}: test-sweep takes only --root, --help and the cards file`;
  if (args.length === 0) return "name the cards file: none is given";
  return args.length > 1 ? `leave out ${shownName(args[1])}: test-sweep reads one cards file` : null;
}

const { root, rest, refused } = rootOption(process.argv.slice(2));
const slip = refused || findSlip(rest);
if (rest.includes("--help")) { say(USAGE); say(CARDS_FORMAT); }
else if (slip) { say(`test-sweep: ${slip}`); say(USAGE); process.exitCode = 2; }
else process.exitCode = await writeSweepLines({ dir: root, cardsFile: rest[0] }, say);
