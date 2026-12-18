#!/usr/bin/env node
// @level main
// Roadkeeper — the transcript reader: a session's or an agent's transcript printed from a start to an end, one message
// line each, its number as `grep -n` gives it (the file's bytes split on `\n`, counted from 1), its kind and its time,
// then its text: message text whole, a tool call's name and input, a tool result or an attachment cut at 2,000
// characters, or whole under --whole. Only user, assistant, system and attachment lines print, under --owner only the
// typed user lines (the transcripts module's isTypedByOwner), in an agent's transcript the session's brief; a closing line counts the rest by kind. A start and
// an end are each a text, a line number or an ISO time matched against each entry's timestamp; a time range runs to its
// last line inside it, past lines written out of time order. With no end it prints
// 20 lines, with an end at most 500, then the next line's number to go on from. Several transcripts are read one
// after another, each under a line naming its path, each capped on its own. A cited line is found again with `grep -n`.
//   node transcript-lines.mjs <transcript> [<transcript> ...] (--from-text <t> | --from-line <n> | --from-time <iso>)
//     [--to-text <t> | --to-line <n> | --to-time <iso>] [--owner] [--whole]
//
// Reads: each transcript named by path, at most 100 a call, read-only, a line at a time, never held whole, inside
// Claude Code's transcript folder for the project the command runs in (under CLAUDE_CONFIG_DIR, else ~/.claude), a
// plain file with no link on the way from the config folder (CODING_STANDARDS.md's Security). The text it prints is the
// transcript's: printed, never run.
// Refuses, with a first line saying what to give, before any transcript is read: more than 100 transcripts; a path
// outside that folder, a link on the way, no plain file, a file it cannot read, with the read's cause; an option it
// does not know; a time that is no ISO time with its zone; an end before the start. Refuses, for a transcript: a start
// no line holds, a time range no line's time falls in; a --to-text no line from the start on holds; of several, that
// refusal goes under its path, the rest are read, and the call exits 1.
// A line over 64 MB is not parsed: it is counted as skipped.
// The cap it was made for: Roadkeeper's own session transcript 847deff9-….jsonl, on 2026-12-04 2.15 GB in 511,055
// lines. Timed whole by PowerShell's Measure-Command, the machine's load unmeasured: from line 510,900,
// 20 printed lines, 2.2 s; a --from-text no line holds, the whole file read, 3.5 s. On 2026-12-11, 2.47 GB in 566,932
// lines, timed by a Node script spawning it: a --from-time no line's time reaches, each line parsed for its time,
// 8.3 s; a --from-text no line holds, 1.8 s.

import { closeSync, openSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { noLinkOnTheWay, readPlainFileStats } from "./_files.mjs";
import { cutAt, shownName } from "./_text.mjs";
import { findTranscriptFolder, isTypedByOwner } from "./transcripts/transcripts.mjs";
import { readLines } from "./_transcript-lines.mjs";
import { formatTranscriptLine } from "./_format-transcript-line.mjs";

const PRINTED_KINDS = new Set(["user", "assistant", "system", "attachment"]); // the message kinds; the rest is bookkeeping
const RESULT_CHARACTERS = 2000; // characters of a result printed: about one in ten results runs over it, when measured
const LINES_WITH_NO_END = 20; // printed lines with no end given: a look at where the start sits, read on by --from-line
// printed lines at most with an end given: bounds what one run holds; a 511,400-line range held 120 MB
const LINES_WITH_AN_END = 500;
// transcripts one call reads: the most subagents one slice's table named was 60, measured on 2026-12-11
const MAX_TRANSCRIPTS_A_CALL = 100;
const QUOTE_CAP = 200; // characters of a given text quoted back in a refusal
const KIND_CAP = 60; // characters of a skipped line's kind named in the closing line: Claude Code's are under 30
const LINE_NUMBER = /^[1-9]\d{0,9}$/; // a line number as given: a whole number from 1
// a time as given: an ISO date and time with its zone, so it never reads as the machine's local time
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;
const LINE_PREFIX = "transcript-lines.mjs: "; // the start of every line the command says itself
const START_OPTIONS = new Set(["--from-text", "--from-line", "--from-time"]); // the options naming a start, one a call
const END_OPTIONS = new Set(["--to-text", "--to-line", "--to-time"]); // the options naming an end, at most one a call

// what --help prints
const USAGE = `usage: node transcript-lines.mjs <transcript> [<transcript> ...] (--from-text <t> | --from-line <n> | --from-time <iso>)
         [--to-text <t> | --to-line <n> | --to-time <iso>] [--owner] [--whole]
  <transcript>   a transcript in Claude Code's transcript folder for this project; at most 100, each read
                 in turn under a line naming its path, each capped on its own
  --from-text    start at the first line holding the text, from the file's start
  --from-line    start at this line number, as grep -n gives it
  --from-time    start at the first line whose time is at or after this ISO time, its zone given
                 (2026-11-01T10:00:00Z), and at or before a --to-time
  --to-text      end at the first line holding the text, from the start line on; ends are printed
  --to-line      end at this line number
  --to-time      end at the last line whose time is at or before this ISO time
  --owner        print only the typed user lines: the owner's messages in a session's
                 transcript, the session's brief in an agent's
  --whole        print tool results and attachments uncut; else each is cut at 2,000 characters
With no end, 20 printed lines, then the next line's number; with an end, at most 500, then the same. Only user, assistant, system and attachment lines print;
the closing line counts the rest by kind.
`;

const fail = (line) => { process.stderr.write(LINE_PREFIX + line + "\n"); process.exit(1); };

// a text given on the command line, cut, in quotes
const quote = (text) => JSON.stringify(text.length > QUOTE_CAP ? cutAt(text, QUOTE_CAP) + "…" : text);

// a tool result's or an attachment's text cut at RESULT_CHARACTERS, saying how many it left out
function cutAtResultCap(text) {
  const kept = cutAt(text, RESULT_CHARACTERS);
  if (kept === text) return text;
  return `${kept}… (${text.length - kept.length} characters left out; --whole prints them)`;
}

// a tool result's or an attachment's text whole, as --whole prints it
const keepWhole = (text) => text;

// whether a message line prints: every one, or under --owner only one the owner typed (the transcripts module's
// isTypedByOwner)
const isAnyMessage = () => true;

// an ISO time as given, in milliseconds, or the command stops
function parseTime(value, option) {
  const time = ISO_TIME.test(value) ? Date.parse(value) : NaN;
  if (Number.isNaN(time)) fail(`give ${option} an ISO time with its zone, such as 2026-11-01T10:00:00Z; ${quote(value)} is not one`);
  return time;
}

// The bound an option gives: { kind, value, given }, `kind` the option's last word, "text", "line" or "time"; `value`
// the text, the line number, or the time in milliseconds; `given` the value as given. A mistaken value stops the command.
function takeValue(argv, at, option) {
  const given = argv[at + 1];
  if (given === undefined || given === "") fail(`give ${option} a value; --help lists the options.`);
  const kind = option.slice(option.lastIndexOf("-") + 1);
  if (kind === "time") return { kind, value: parseTime(given, option), given };
  if (kind === "line" && !LINE_NUMBER.test(given)) fail(`give ${option} a line number, such as 120; ${given} is not one`);
  return { kind, value: kind === "line" ? Number(given) : given, given };
}

const START_NAMES = { line: "the start, line", time: "the --from-time," }; // a start's words in a refusal, by its kind

// the refusal for an end before the start, both lines or both times, or null
function sayEndBeforeStart(from, to) {
  const isBefore = to !== null && to.kind === from.kind && from.kind !== "text" && to.value < from.value;
  return isBefore ? `give a --to-${to.kind} at or after ${START_NAMES[from.kind]} ${from.given}; ${to.given} is before it` : null;
}

// The options the arguments give, each read as it comes: { transcripts, from, to, showResult, isShown }, from and to
// lists; a mistaken option stops the command.
function readOptions(argv) {
  const given = { transcripts: [], from: [], to: [], showResult: cutAtResultCap, isShown: isAnyMessage };
  for (let at = 0; at < argv.length; at++) {
    const arg = argv[at];
    if (arg === "--whole") given.showResult = keepWhole;
    else if (arg === "--owner") given.isShown = isTypedByOwner;
    else if (START_OPTIONS.has(arg)) given.from.push(takeValue(argv, at++, arg));
    else if (END_OPTIONS.has(arg)) given.to.push(takeValue(argv, at++, arg));
    else if (arg.startsWith("--")) fail(`give only the options --help lists; ${arg} is not one`);
    else given.transcripts.push(arg);
  }
  return given;
}

// The request the arguments make: { transcripts, from, to, showResult, isShown }, from and to each a bound
// (takeValue's), to null for none, showResult how a tool result or an attachment prints (cutAtResultCap, or keepWhole
// under --whole), isShown which message lines print (isAnyMessage, or isTypedByOwner under --owner); a mistaken call
// stops the command before any transcript is read.
function parseArgs(argv) {
  const given = readOptions(argv);
  if (given.transcripts.length === 0) fail("give a transcript's path first. --help lists the options.");
  if (given.transcripts.length > MAX_TRANSCRIPTS_A_CALL) {
    fail(`split the call: give at most ${MAX_TRANSCRIPTS_A_CALL} transcripts in one; ${given.transcripts.length} are given`);
  }
  if (given.from.length !== 1) fail("give one start, --from-text <text>, --from-line <n> or --from-time <iso>. --help lists the options.");
  if (given.to.length > 1) fail("give at most one end, --to-text <text>, --to-line <n> or --to-time <iso>. --help lists the options.");
  const request = { ...given, from: given.from[0], to: given.to[0] || null };
  const endBeforeStart = sayEndBeforeStart(request.from, request.to);
  if (endBeforeStart) fail(endBeforeStart);
  return request;
}

// The transcript's path, resolved, when it is a plain file inside `folder` with no link on the way from `config`:
// { path } or { refused }.
function checkTranscriptPath(given, { folder, config }) {
  const path = resolve(given);
  const rest = relative(folder, path);
  const isInside = rest !== "" && rest !== ".." && !rest.startsWith(".." + sep) && !isAbsolute(rest);
  if (!isInside) return { refused: `give a transcript inside ${folder}; ${path} is not in it` };
  if (!noLinkOnTheWay(config, path)) {
    return { refused: `give the transcript's own path, with no link on the way from ${config}; ${path} is reached through one` };
  }
  let stats;
  try {
    stats = readPlainFileStats(path);
  } catch (error) {
    return { refused: `give a transcript file inside ${folder}; ${path} could not be read (${error.code ?? shownName(error.message)})` };
  }
  return stats ? { path } : { refused: `give a transcript file inside ${folder}; ${path} is no plain file` };
}

// Each given transcript's path, resolved and checked (checkTranscriptPath); the first refused stops the command.
function checkTranscriptPaths(transcripts, env) {
  const found = findTranscriptFolder(process.cwd(), env);
  if (found.refused) fail(`run it in the project whose transcript it is: ${found.refused}`);
  return transcripts.map((given) => {
    const { path, refused } = checkTranscriptPath(given, found);
    return refused ? fail(refused) : path;
  });
}

// the bytes a line holds a text by: as given, and as a JSON string spells it inside the line
function encodeSpellings(text) {
  const asJson = JSON.stringify(text).slice(1, -1);
  return [...new Set([text, asJson])].map((spelling) => Buffer.from(spelling, "utf8"));
}

// whether the line's bytes hold any of the spellings; a line over the cap holds none
const holds = (bytes, spellings) => bytes !== null && spellings.some((spelling) => bytes.indexOf(spelling) >= 0);

// each line of the open file, { number, bytes }, numbered from 1
function* numberLines(fd) {
  let number = 0;
  for (const bytes of readLines(fd)) yield { number: ++number, bytes };
}

// the iterator's next line, or null at the file's end
const takeNext = (lines) => { const next = lines.next(); return next.done ? null : next.value; };

// The line's entry, the kind it is skipped as, and its time: { entry, skippedAs, time }, entry null for a skipped
// line, time in milliseconds or null when it has none.
function parseLine(bytes) {
  if (bytes === null) return { entry: null, skippedAs: "over the 64 MB cap", time: null };
  let entry;
  try { entry = JSON.parse(bytes.toString("utf8")); } catch { return { entry: null, skippedAs: "no JSON", time: null }; }
  const kind = entry && typeof entry.type === "string" ? entry.type : null;
  const stamped = kind === null || typeof entry.timestamp !== "string" ? NaN : Date.parse(entry.timestamp);
  const time = Number.isNaN(stamped) ? null : stamped;
  if (kind === null) return { entry: null, skippedAs: "no type", time };
  return PRINTED_KINDS.has(kind) ? { entry, skippedAs: null, time } : { entry: null, skippedAs: kind.slice(0, KIND_CAP), time };
}

// whether the end is a --to-time
const isTimeEnd = (to) => to !== null && to.kind === "time";

// whether the line's time is past a --to-time, so the range ended before it
const isPastEnd = (time, to) => isTimeEnd(to) && time !== null && time > to.value;

// whether a line's time falls in the range a --from-time starts, up to a --to-time when one is given
const isInTimeRange = (time, from, to) => time !== null && time >= from.value && !isPastEnd(time, to);

// the refusal for a --from-time no line's time reaches inside the range
function sayNoLineInTime(from, to) {
  if (isTimeEnd(to)) return `give a time range a line's time falls in; no line's time is from ${from.given} to ${to.given}`;
  return `give a --from-time a line's time reaches; no line's time is at or after ${from.given}`;
}

// whether the line is the start the request's from names
function isStart(line, request, spellings) {
  if (request.from.kind === "text") return holds(line.bytes, spellings);
  if (request.from.kind === "line") return line.number === request.from.value;
  return isInTimeRange(parseLine(line.bytes).time, request.from, request.to);
}

// The start line, read from the file's start: { number, bytes }, or { refused } when no line is it.
function findStart(lines, request) {
  const from = request.from;
  const spellings = from.kind === "text" ? encodeSpellings(from.value) : null;
  let last = 0;
  for (let line = takeNext(lines); line; line = takeNext(lines)) {
    last = line.number;
    if (isStart(line, request, spellings)) return line;
  }
  if (from.kind === "text") return { refused: `give a --from-text a line holds; no line holds ${quote(from.value)}` };
  if (from.kind === "line") return { refused: `give a --from-line of at most ${last}, the transcript's last line; ${from.value} is past it` };
  return { refused: sayNoLineInTime(from, request.to) };
}

// the closing line counting the lines skipped, by kind in the order first met
const formatSkipped = (skipped) => LINE_PREFIX + "skipped: " +
  (skipped.size ? [...skipped].map(([kind, count]) => `${kind} ${count}`).join(", ") : "none");

// whether the line ends the range: the --to-line's number, or the first line holding the --to-text; a --to-time range
// runs to its last line inside it (RangeLines)
function isEnd(line, to, toSpellings) {
  if (to.kind === "line") return line.number === to.value;
  return toSpellings !== null && holds(line.bytes, toSpellings);
}

// a line read for the range: { number, skippedAs, text }, `skippedAs` the kind it is counted as when it does not print
// (under --owner, a message the owner did not type), else null and `text` its printed line
function readOutcome(number, parsed, request) {
  const skippedAs = parsed.entry && !request.isShown(parsed.entry) ? parsed.entry.type : parsed.skippedAs;
  return { number, skippedAs, text: skippedAs === null ? formatTranscriptLine(number, parsed.entry, request.showResult) : null };
}

// A range's lines in order, at most `most` printed, the rest counted by kind. Under a --to-time, a line past the end or
// with no time is held: kept with those before it when a later line falls inside the range, else left out, so the range
// runs to its last line inside it though a transcript is not in time order. At most the printed lines' room is held;
// `reached` is the printed line that fills it, else null.
class RangeLines {
  constructor(most) {
    Object.assign(this, { most, printedLines: [], skipped: new Map(), held: [], heldSkips: new Map(), isHolding: false, reached: null });
  }

  get isHeldFull() { return this.held.length >= this.most - this.printedLines.length; }

  // a line past the end held, a skipped one counted toward the next printed one; once the held lines fill the room,
  // left out
  hold(outcome) {
    this.isHolding = true;
    if (this.isHeldFull) return;
    if (outcome.skippedAs !== null) this.heldSkips.set(outcome.skippedAs, (this.heldSkips.get(outcome.skippedAs) || 0) + 1);
    else { this.held.push({ ...outcome, skipsBefore: this.heldSkips }); this.heldSkips = new Map(); }
  }

  // a line inside the range kept, the lines held before it first, up to the room
  keep(outcome) {
    for (const item of this.held) if (!this.add(item, item.skipsBefore)) return;
    this.add(outcome, this.heldSkips);
    Object.assign(this, { held: [], heldSkips: new Map(), isHolding: false });
  }

  // a line added after the kinds skipped before it; false once the room is filled
  add(outcome, skipsBefore) {
    for (const [kind, count] of skipsBefore) this.skipped.set(kind, (this.skipped.get(kind) || 0) + count);
    if (outcome.skippedAs !== null) this.skipped.set(outcome.skippedAs, (this.skipped.get(outcome.skippedAs) || 0) + 1);
    else this.printedLines.push(outcome.text);
    if (this.printedLines.length === this.most) this.reached = outcome.number;
    return this.reached === null;
  }

  // the printed lines, the closing line counting the skipped, then `after`
  closeLines(...after) { return [...this.printedLines, formatSkipped(this.skipped), ...after]; }
}

// The lines from `start` to the end the request names, at most LINES_WITH_AN_END printed lines, or LINES_WITH_NO_END
// with none: { printedLines }, the lines to print, or { refused } when a --to-text is on no line from the start on.
function readRange(lines, start, request) {
  const to = request.to;
  const toSpellings = to !== null && to.kind === "text" ? encodeSpellings(to.value) : null;
  const range = new RangeLines(to ? LINES_WITH_AN_END : LINES_WITH_NO_END);
  let last = start.number;
  for (let line = start; line; line = takeNext(lines)) {
    last = line.number;
    const parsed = parseLine(line.bytes);
    const isHeld = isTimeEnd(to) && (parsed.time === null || isPastEnd(parsed.time, to));
    if (isHeld) range.hold(readOutcome(line.number, parsed, request));
    else range.keep(readOutcome(line.number, parsed, request));
    if (isHeld) continue;
    if (to && isEnd(line, to, toSpellings)) return { printedLines: range.closeLines() };
    if (range.reached !== null) return { printedLines: range.closeLines(sayNext(lines, line.number, range.reached)) };
  }
  if (toSpellings) return { refused: `give a --to-text a line holds from the start, line ${start.number}, on; no line holds ${quote(to.value)}` };
  return { printedLines: range.isHolding ? range.closeLines() : range.closeLines(`${LINE_PREFIX}end of the transcript at line ${last}`) };
}

// the closing line naming the line after `reached`, the last printed, or the transcript's end when `reached` is
// `number`, the line read last, and no line follows
function sayNext(lines, number, reached) {
  const isLastLine = reached === number && !takeNext(lines);
  return isLastLine ? `${LINE_PREFIX}end of the transcript at line ${number}` : `${LINE_PREFIX}next: --from-line ${reached + 1}`;
}

// The request's lines from the open file: { printedLines } or { refused }.
function readRequested(fd, request) {
  const lines = numberLines(fd);
  const start = findStart(lines, request);
  if (start.refused) return start;
  const endBeforeStart = sayEndBeforeStart({ kind: "line", value: start.number, given: start.number }, request.to);
  return endBeforeStart ? { refused: endBeforeStart } : readRange(lines, start, request);
}

// The request's lines from the transcript at `path`: { printedLines } or { refused }.
function readTranscript(path, request) {
  const fd = openSync(path, "r");
  try { return readRequested(fd, request); } finally { closeSync(fd); }
}

// Several transcripts read in turn, each under a line naming its path, a refusal under it in place of its lines;
// the call exits 1 when any was refused.
function printEachTranscript(paths, request) {
  let isAnyRefused = false;
  for (const path of paths) {
    const range = readTranscript(path, request);
    isAnyRefused ||= Boolean(range.refused);
    const lines = range.refused ? [LINE_PREFIX + range.refused] : range.printedLines;
    process.stdout.write([`${LINE_PREFIX}transcript ${path}`, ...lines].join("\n") + "\n");
  }
  if (isAnyRefused) process.exitCode = 1;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help")) { process.stdout.write(USAGE); return; }
  const request = parseArgs(argv);
  const paths = checkTranscriptPaths(request.transcripts, process.env);
  if (paths.length > 1) { printEachTranscript(paths, request); return; }
  const range = readTranscript(paths[0], request);
  if (range.refused) fail(range.refused);
  process.stdout.write(range.printedLines.join("\n") + "\n");
}

main();
