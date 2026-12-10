#!/usr/bin/env node
// @level main
// Roadkeeper — the transcript reader: a session's or an agent's transcript printed from a start to an end, one message
// line each, its number as `grep -n` gives it (the file's bytes split on `\n`, counted from 1), its kind and its time,
// then its text: message text whole, a tool call's name and input, a tool result or an attachment cut at 2,000
// characters, or whole under --whole. Only user, assistant, system and attachment lines print; a closing line counts the
// rest by kind. With no end it prints 20 lines, with an end at most 500, then the next line's number to go on from. A
// cited line is found again with `grep -n`.
//   node transcript-lines.mjs <transcript> (--from-text <t> | --from-line <n>) [--to-text <t> | --to-line <n>] [--whole]
//
// Reads: one transcript named by path, read-only, a line at a time, never held whole, inside Claude Code's transcript
// folder for the project the command runs in (under CLAUDE_CONFIG_DIR, else ~/.claude), a plain file with no link on the
// way from the config folder (CODING_STANDARDS.md's Security). The text it prints is the transcript's: printed, never
// run.
// Refuses, with a first line saying what to give: a path outside that folder, a link on the way, no plain file, a file
// it cannot read, with the read's cause; an
// option it does not know; a start no line holds; an end before the start; a --to-text no line from the start on holds.
// A line over 64 MB is not parsed: it is counted as skipped.
// The cap it was made for: Roadkeeper's own session transcript 847deff9-….jsonl, on 2026-12-04 2.15 GB in 511,055
// lines. Timed whole by PowerShell's Measure-Command, the machine's load unmeasured: from line 510,900,
// 20 printed lines, 2.2 s; a --from-text no line holds, the whole file read, 3.5 s.

import { closeSync, openSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { noLinkOnTheWay, readPlainFileStats } from "./_files.mjs";
import { cutAt, shownName } from "./_text.mjs";
import { findTranscriptFolder } from "./transcripts/transcripts.mjs";
import { readLines } from "./_transcript-lines.mjs";

const PRINTED_KINDS = new Set(["user", "assistant", "system", "attachment"]); // the message kinds; the rest is bookkeeping
const RESULT_CHARACTERS = 2000; // characters of a result printed: about one in ten results runs over it, when measured
const LINES_WITH_NO_END = 20; // printed lines with no end given: a look at where the start sits, read on by --from-line
// printed lines at most with an end given: bounds what one run holds; a 511,400-line range held 120 MB
const LINES_WITH_AN_END = 500;
const QUOTE_CAP = 200; // characters of a given text quoted back in a refusal
const KIND_CAP = 60; // characters of a skipped line's kind named in the closing line: Claude Code's are under 30
const INDENT = "    "; // before each further line of a printed line's text, so a printed line's head starts a line
const LINE_NUMBER = /^[1-9]\d{0,9}$/; // a line number as given: a whole number from 1
const LINE_PREFIX = "transcript-lines.mjs: "; // the start of every line the command says itself

// what --help prints
const USAGE = `usage: node transcript-lines.mjs <transcript> (--from-text <t> | --from-line <n>) [--to-text <t> | --to-line <n>] [--whole]
  <transcript>   a transcript in Claude Code's transcript folder for this project
  --from-text    start at the first line holding the text, from the file's start
  --from-line    start at this line number, as grep -n gives it
  --to-text      end at the first line holding the text, from the start line on; ends are printed
  --to-line      end at this line number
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

// the value an option takes, or the command stops
function takeValue(argv, at, option) {
  const value = argv[at + 1];
  if (value === undefined || value === "") fail(`give ${option} a value; --help lists the options.`);
  if (option.endsWith("-line") && !LINE_NUMBER.test(value)) fail(`give ${option} a line number, such as 120; ${value} is not one`);
  return option.endsWith("-line") ? { line: Number(value) } : { text: value };
}

// the refusal for an end line before the start line, or null
function sayEndBeforeStart(start, to) {
  const isBefore = Boolean(to) && to.line < start; // a --to-text has no line: never before
  return isBefore ? `give a --to-line at or after the start, line ${start}; ${to.line} is before it` : null;
}

// The request the arguments make: { transcript, from, to, showResult }, from and to each { text } or { line }, to null
// for none, showResult how a tool result or an attachment prints (cutAtResultCap, or keepWhole under --whole); a
// mistaken call stops the command.
function parseArgs(argv) {
  const given = { transcript: null, from: [], to: [], showResult: cutAtResultCap };
  for (let at = 0; at < argv.length; at++) {
    const arg = argv[at];
    if (arg === "--whole") given.showResult = keepWhole;
    else if (arg === "--from-text" || arg === "--from-line") given.from.push(takeValue(argv, at++, arg));
    else if (arg === "--to-text" || arg === "--to-line") given.to.push(takeValue(argv, at++, arg));
    else if (arg.startsWith("--")) fail(`give only the options --help lists; ${arg} is not one`);
    else if (given.transcript === null) given.transcript = arg;
    else fail(`give one transcript; ${arg} is a second`);
  }
  if (given.transcript === null) fail("give a transcript's path first. --help lists the options.");
  if (given.from.length !== 1) fail("give one start, --from-text <text> or --from-line <n>. --help lists the options.");
  if (given.to.length > 1) fail("give at most one end, --to-text <text> or --to-line <n>. --help lists the options.");
  const request = { transcript: given.transcript, from: given.from[0], to: given.to[0] || null, showResult: given.showResult };
  const endBeforeStart = request.from.line === undefined ? null : sayEndBeforeStart(request.from.line, request.to);
  if (endBeforeStart) fail(endBeforeStart);
  return request;
}

// The transcript's path, resolved, when it is a plain file inside the project's transcript folder with no link on the
// way from the config folder: { path } or { refused }.
function checkTranscriptPath(given, env) {
  const { folder, config, refused } = findTranscriptFolder(process.cwd(), env);
  if (refused) return { refused: `run it in the project whose transcript it is: ${refused}` };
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

// The start line, read from the file's start: { number, bytes }, or { refused } when no line is it.
function findStart(lines, from) {
  const spellings = from.text === undefined ? null : encodeSpellings(from.text);
  let last = 0;
  for (let line = takeNext(lines); line; line = takeNext(lines)) {
    last = line.number;
    if (spellings ? holds(line.bytes, spellings) : line.number === from.line) return line;
  }
  if (spellings) return { refused: `give a --from-text a line holds; no line holds ${quote(from.text)}` };
  return { refused: `give a --from-line of at most ${last}, the transcript's last line; ${from.line} is past it` };
}

// a tool result's content joined into text: a string, or its blocks' text, any other block named by its type
function joinResultText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return JSON.stringify(content ?? null);
  return content.map((block) => (block && typeof block.text === "string" ? block.text : `[${block && block.type}]`)).join("\n");
}

// one block of a message's content as text, a tool result's shown by `showResult` (parseArgs')
function formatBlock(block, showResult) {
  if (!block || typeof block !== "object") return JSON.stringify(block ?? null);
  if (block.type === "text") return String(block.text);
  if (block.type === "thinking") return `[thinking] ${block.thinking ?? ""}`;
  if (block.type === "tool_use") return `[tool call ${block.name}] ${JSON.stringify(block.input ?? null)}`;
  if (block.type === "tool_result") {
    return `[tool result${block.is_error ? ", error" : ""}] ${showResult(joinResultText(block.content))}`;
  }
  return `[${block.type}]`;
}

// a message line's text: its content's text whole, its tool results shown by `showResult`
function formatMessage(entry, showResult) {
  const content = entry.message && entry.message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((block) => formatBlock(block, showResult)).join("\n");
  return "[no message]";
}

// A printed line's text: a message's, a system line's subtype and content, or an attachment's type and fields, a
// tool result or an attachment shown by `showResult`.
function formatText(entry, showResult) {
  if (entry.type === "system") {
    const content = typeof entry.content === "string" ? entry.content : JSON.stringify(entry.content ?? null);
    return `${entry.subtype ?? "system"}: ${content}`;
  }
  if (entry.type === "attachment") {
    const attachment = entry.attachment || {};
    return `[${attachment.type}] ${showResult(JSON.stringify(attachment))}`;
  }
  return formatMessage(entry, showResult);
}

// the entry a line holds, or the kind it is skipped as: { entry } or { skippedAs }
function parseLine(bytes) {
  if (bytes === null) return { skippedAs: "over the 64 MB cap" };
  let entry;
  try { entry = JSON.parse(bytes.toString("utf8")); } catch { return { skippedAs: "no JSON" }; }
  const kind = entry && typeof entry.type === "string" ? entry.type : null;
  if (kind === null) return { skippedAs: "no type" };
  return PRINTED_KINDS.has(kind) ? { entry } : { skippedAs: kind.slice(0, KIND_CAP) };
}

// a printed line: its number, kind and time, then its text, each further line indented, a tool result or an
// attachment shown by `showResult`
function formatLine(number, entry, showResult) {
  const time = typeof entry.timestamp === "string" ? entry.timestamp : "no time";
  const text = formatText(entry, showResult).split("\n").join("\n" + INDENT);
  return `${number} ${entry.type} ${time}  ${text}`;
}

// the closing line counting the lines skipped, by kind in the order first met
const formatSkipped = (skipped) => LINE_PREFIX + "skipped: " +
  (skipped.size ? [...skipped].map(([kind, count]) => `${kind} ${count}`).join(", ") : "none");

// whether the line ends the range: the --to-line's number, or the first line holding the --to-text
const isEnd = (line, to, toSpellings) => (to.line !== undefined ? line.number === to.line : holds(line.bytes, toSpellings));

// The lines from `start` to the end the request names, at most LINES_WITH_AN_END printed lines, or LINES_WITH_NO_END
// with none: { printedLines }, the lines to print, or { refused } when a --to-text is on no line from the start on.
function readRange(lines, start, request) {
  const printedLines = [];
  const skipped = new Map();
  const to = request.to;
  const toSpellings = to && to.text !== undefined ? encodeSpellings(to.text) : null;
  const most = to ? LINES_WITH_AN_END : LINES_WITH_NO_END;
  let last = start.number;
  for (let line = start; line; line = takeNext(lines)) {
    last = line.number;
    const { entry, skippedAs } = parseLine(line.bytes);
    if (entry) printedLines.push(formatLine(line.number, entry, request.showResult));
    else skipped.set(skippedAs, (skipped.get(skippedAs) || 0) + 1);
    if (to && isEnd(line, to, toSpellings)) return { printedLines: [...printedLines, formatSkipped(skipped)] };
    if (printedLines.length === most) {
      return { printedLines: [...printedLines, formatSkipped(skipped), sayNext(lines, line.number)] };
    }
  }
  if (toSpellings) return { refused: `give a --to-text a line holds from the start, line ${start.number}, on; no line holds ${quote(to.text)}` };
  return { printedLines: [...printedLines, formatSkipped(skipped), `${LINE_PREFIX}end of the transcript at line ${last}`] };
}

// the closing line naming the line after `number`, or the transcript's end when there is none
const sayNext = (lines, number) => (takeNext(lines)
  ? `${LINE_PREFIX}next: --from-line ${number + 1}` : `${LINE_PREFIX}end of the transcript at line ${number}`);

// The request's lines from the open file: { printedLines } or { refused }.
function readRequested(fd, request) {
  const lines = numberLines(fd);
  const start = findStart(lines, request.from);
  if (start.refused) return start;
  const endBeforeStart = sayEndBeforeStart(start.number, request.to);
  return endBeforeStart ? { refused: endBeforeStart } : readRange(lines, start, request);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help")) { process.stdout.write(USAGE); return; }
  const request = parseArgs(argv);
  const { path, refused } = checkTranscriptPath(request.transcript, process.env);
  if (refused) fail(refused);
  const fd = openSync(path, "r");
  let range;
  try { range = readRequested(fd, request); } finally { closeSync(fd); }
  if (range.refused) fail(range.refused);
  process.stdout.write(range.printedLines.join("\n") + "\n");
}

main();
