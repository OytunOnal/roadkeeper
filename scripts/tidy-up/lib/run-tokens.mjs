// @level infrastructure
// Roadkeeper — a tidy-up run's tokens: the session whose call wrote the run's record, found as the retro finds the
// session whose call added a label, its transcript cut to the run's window, and its agents' transcripts written in the
// window; each message counted once by its id, its last usage line kept, its four usage fields summed. Reads only
// through the transcripts module, which reads the project's transcript folder read-only (CODING_STANDARDS.md's
// Security) and lists at most its cap of sessions and of agents, the newest; the transcripts are read one at a time;
// a usage field that is no count is left out and counted.

import { findLatestMatchingSession, findToolCalls, listAgentsWrittenSince, listSessionsWrittenSince, readEntriesIn }
  from "../../transcripts/transcripts.mjs";
import { isPlainObject } from "../../_shape.mjs";
import { toSlashes } from "../../_text.mjs";

// the usage fields summed, as Claude Code's transcripts name them: input, cache writes, cache reads, output
const USAGE_FIELDS = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"];
const WRITING_TOOLS = ["Write", "Edit"]; // the tools whose call writes the file its file_path names

// Whether a tool call writes the file at `recordPath`, the record's path from the root.
function isRecordWrite(call, recordPath) {
  const isWriting = WRITING_TOOLS.includes(call.name);
  const path = isWriting && typeof call.input?.file_path === "string" ? toSlashes(call.input.file_path) : "";
  return path === recordPath || path.endsWith(`/${recordPath}`);
}

// The latest of `entries` ({ entry, time }) holding a call writing the record at `recordPath`: { called }, or null.
function findRecordWrite(entries, recordPath) {
  const writes = entries.filter(({ entry }) => findToolCalls(entry).some((call) => isRecordWrite(call, recordPath)));
  return writes.length ? { called: Math.max(...writes.map((e) => e.time)) } : null;
}

// Each assistant message's usage line among `entries`, in their order: [its id, its usage].
const listUsages = (entries) => entries.map(({ entry }) => (entry?.type === "assistant" ? entry.message : null))
  .filter((message) => isPlainObject(message) && typeof message.id === "string" && isPlainObject(message.usage))
  .map((message) => [message.id, message.usage]);

// The usages' fields summed: { tokens, skipped }, `skipped` the fields that are no count, left out.
function sumUsages(usages) {
  const values = [...usages].flatMap((usage) => USAGE_FIELDS.map((field) => usage[field]));
  const counts = values.filter((value) => Number.isSafeInteger(value) && value >= 0);
  return { tokens: counts.reduce((sum, value) => sum + value, 0), skipped: values.length - counts.length };
}

// Each message's last usage line in `transcripts`, read one at a time in `window`, by its id: { usages, linesSkipped,
// linesUnparsed, unreadable }, the counts of lines over the cap, lines that are no JSON and transcripts unreadable.
function readLastUsages(transcripts, window) {
  const usages = new Map();
  const counts = { linesSkipped: 0, linesUnparsed: 0, unreadable: 0 };
  for (const transcript of transcripts) {
    const read = readEntriesIn(transcript.path, window);
    for (const [id, usage] of listUsages(read.entries)) usages.set(id, usage);
    counts.linesSkipped += read.skipped ?? 0;
    counts.linesUnparsed += read.unparsed ?? 0;
    counts.unreadable += Number(read.isUnreadable ?? 0);
  }
  return { usages, ...counts };
}

// The run's tokens, its record at `recordPath` (from the root) and its window `window` ({ from, to }, milliseconds), in
// the project at `root`, its config folder read from `env`: { tokens, skipped, cut }, `cut` the counts of what was not
// read (sessions and agents' transcripts over the transcripts' cap, lines over the lines' cap, lines in the window that
// are no JSON, transcripts unreadable, links, folders unlisted); or { notCounted, cut }, the words saying why none was
// counted.
export function countRunTokens(root, { recordPath, window }, env) {
  const listed = listSessionsWrittenSince(root, env, window.from);
  if (listed.refused) return { notCounted: listed.refused };
  const found = findLatestMatchingSession(listed.sessions, window, (entries) => findRecordWrite(entries, recordPath));
  if (found === null) return { notCounted: `no session's call in the run's window wrote ${recordPath}`, cut: { sessionsUnsearched: listed.left } };
  const { agents, left, links, isUnlisted } = listAgentsWrittenSince(found.transcript, window.from);
  const { usages, ...counts } = readLastUsages([found.transcript, ...agents], window);
  const cut = { sessionsUnsearched: listed.left, agentsLeft: left, ...counts, links, unlisted: Number(isUnlisted) };
  return { ...sumUsages(usages.values()), cut };
}
