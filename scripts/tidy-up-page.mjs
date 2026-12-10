#!/usr/bin/env node
// @level main
// Roadkeeper — the tidy-up page: `node <roadkeeper>/scripts/tidy-up-page.mjs [--root <path>] ([--usage-start | --usage-end]
// <run record> | --cards <cards file>)`.
//
// Acts on the tree --root names, else the directory it is run in (scripts/_root-option.mjs). Reads the run record the
// session running tidy-up writes after each item, in the format --help prints (RECORD_FORMAT, whose one home is
// scripts/tidy-up/lib/run-record.mjs), and the earlier runs' records in .run/tidy-up/ for "skipped again"; writes the
// run's page, .run/tidy-up/<the run's start, YYYY-MM-DD-HHMM>.html, self-contained, and prints its path as its last line
// (scripts/tidy-up/). An earlier record it cannot read is named on a line and left out.
// --usage-start writes into the record the plan reading at the run's start, from the status line's input in Claude
// Code's config folder; --usage-end writes the plan reading at its end and the run's tokens, from the run's session's
// transcripts there; each draws no page, and a reading or count it cannot take is written null, a line saying why.
// --cards checks the architecture reader's cards file against the cards' format (CARDS_FORMAT, whose one home is
// scripts/tidy-up/lib/architecture-cards.mjs) and counts its cards, exit 0; it writes nothing.
// A relative record or cards file is read from --root's folder, else the working directory.
// Refuses, each with a first line naming the fix, exit 1, no page drawn: a record or cards file outside the root,
// behind a link, no plain file, over its cap or off its format; a linked .run/tidy-up; for --usage-start and
// --usage-end, a record that is no .json file directly in .run/tidy-up, which they write back. A usage slip prints a line naming
// it and the step, then the usage, exit 2; --help prints it and both formats, exit 0.

import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { CARDS_FORMAT, checkCardsFile, LABEL, RECORD_FORMAT, writeRunPage, writeUsageEnd, writeUsageStart } from "./tidy-up/tidy-up.mjs";

// printed on --help and a usage slip
const USAGE = "usage: node tidy-up-page.mjs [--root <path>] ([--usage-start | --usage-end] <run record> | --cards <cards file>)";
const CARDS_OPTION = "--cards"; // the option checking an architecture cards file in place of a run record
const RECORD_NOUN = "run record"; // the file the page job and both usage jobs read, named in their slips
const say = (line) => { process.stdout.write(line + "\n"); };
// the job with no option: the run's page drawn from the record
const PAGE_JOB = { noun: RECORD_NOUN, run: (root, file) => writeRunPage({ root, recordFile: file }, say) };
// each option's one job, in place of drawing the page: the file it reads, and its run, giving its exit code
const JOBS = new Map([
  ["--usage-start", { noun: RECORD_NOUN, run: (root, file) => writeUsageStart({ root, recordFile: file, env: process.env }, say) }],
  ["--usage-end", { noun: RECORD_NOUN, run: (root, file) => writeUsageEnd({ root, recordFile: file, env: process.env }, say) }],
  [CARDS_OPTION, { noun: "cards file", run: (root, file) => checkCardsFile({ root, cardsFile: file }, say) }],
]);

// The job the arguments name: the one its option names, else the page's.
const findJob = (args) => JOBS.get(args.find((a) => JOBS.has(a))) ?? PAGE_JOB;

// the usage slip's line in the arguments but --root's and --help, naming the value and the step, or null
function findSlip(args) {
  const options = args.filter((a) => JOBS.has(a));
  if (options.length > 1) return `leave out ${options[1]}: tidy-up-page takes one of --usage-start, --usage-end and ${CARDS_OPTION}`;
  const rest = args.filter((a) => !JOBS.has(a));
  const option = rest.find((a) => a.startsWith("-"));
  if (option !== undefined) return `leave out ${shownName(option)}: tidy-up-page takes only --root, --usage-start, --usage-end, ${CARDS_OPTION}, --help and one file`;
  const { noun } = findJob(args);
  if (rest.length === 0) return `name the ${noun}: none is given`;
  return rest.length > 1 ? `leave out ${shownName(rest[1])}: tidy-up-page reads one ${noun}` : null;
}

// The job the arguments name, run: its exit code.
const runJob = (root, args) => findJob(args).run(root, args.find((a) => !JOBS.has(a)));

const { root, rest, refused } = rootOption(process.argv.slice(2));
const args = rest.filter((a) => a !== "--help");
const slip = refused || findSlip(args);
if (rest.includes("--help")) { say(USAGE); say(RECORD_FORMAT); say(CARDS_FORMAT); }
else if (slip) { say(`${LABEL}: ${slip}`); say(USAGE); process.exitCode = 2; }
else process.exitCode = runJob(root, args);
