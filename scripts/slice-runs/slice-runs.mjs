// @level main
// Roadkeeper — the retro's table of a slice's runs: the transcripts Claude Code keeps for the project, cut to the
// slice window, one row a run holding a message or a call in it.

import { openTrackerRead } from "../tracker/tracker.mjs";
import { readSlowestInOutputFile } from "./lib/green-output.mjs";
import { findGreens } from "./lib/green-runs.mjs";
import { countHooksAndErrors } from "./lib/hook-and-error-counts.mjs";
import { countAgentWaits, countRun, countWaits } from "./lib/run-counts.mjs";
import { formatRunsTable } from "./lib/runs-table.mjs";
import { findTestRuns } from "./lib/test-runs.mjs";
import { findLatestMatchingSession, findTranscriptFolder, listSessionsWrittenSince, MAX_TRANSCRIPTS, nameRun, pickTranscriptsToRead,
  readEntriesIn, readEntryFacts } from "../transcripts/transcripts.mjs";
import { LINE_BYTES_CAP } from "../_transcript-lines.mjs";
import { findIssuesLabelled } from "./lib/find-issues-labelled.mjs";
import { findOwnersMessage, LABEL_SLACK, LOOKBACK } from "./lib/find-owners-message.mjs";
import { describeWindow, readSliceWindowFrom } from "./slice-window/slice-window.mjs";

// The slice window of `spec` at `root`'s tracker, ending at `now` while the spec is open and the slice holds
// `active`: { window } or { refused } (slice-window.mjs's).
export const readSliceWindow = (root, spec, now) => readSliceWindowFrom((budget) => openTrackerRead(root, budget), spec, now);

// A session's entries as findOwnersMessage takes them: each { time, isTyped, labelled }, `labelled` the issues its
// calls add `active` to (find-issues-labelled.mjs).
const readLabelFacts = (entries) => readEntryFacts(entries)
  .map(({ time, isTyped, calls }) => ({ time, isTyped, labelled: calls.flatMap(findIssuesLabelled) }));

// The owner's message opening `window` (findOwnersMessage's { called, opened }) in the session among `sessions` whose
// call added the label latest, with its `transcript`; null when no session holds the call. Each session is read only
// in `searched`, { from, to }.
const findLatestLabelCall = (sessions, window, searched) => findLatestMatchingSession(sessions, searched,
  (entries) => findOwnersMessage(readLabelFacts(entries), { time: window.from, issues: window.issues }));

// The tracker's window `window` (readSliceWindow's) opened at the owner's last typed message before its first label,
// in the session whose call added it (find-owners-message.mjs), from the project at `root`'s transcripts, its config
// folder read from `env`; opened at the label when no session holds the call or no typed message comes before it:
// { window: { from, to, sentence, sessionsUnsearched } }, `sessionsUnsearched` the sessions over the transcripts' cap not searched;
// or { refused } when the transcript folder cannot be read.
export function openAtOwnersMessage(root, window, env) {
  const searched = { from: window.from - LOOKBACK, to: window.from + LABEL_SLACK };
  const listed = listSessionsWrittenSince(root, env, searched.from);
  if (listed.refused) return { refused: listed.refused };
  const found = findLatestLabelCall(listed.sessions, window, searched);
  const isOpened = found !== null && found.opened !== null;
  const session = isOpened ? nameRun(found.transcript).name : null;
  const from = isOpened ? found.opened : window.from;
  return { window: { from, to: window.to, sentence: describeWindow(window, session), sessionsUnsearched: listed.left } };
}

// a run's green calls: { greens, apart }, the greens, a background green's slowest test files read from the output file
// its notification names, and the calls listed apart from them (green-runs.mjs)
function readGreens(entries) {
  const found = findGreens(entries);
  const greens = found.filter((green) => green.apart === null)
    .map((green) => (green.outputFile === null ? green : { ...green, slowest: readSlowestInOutputFile(green.outputFile) }));
  return { greens, apart: found.filter((green) => green.apart !== null) };
}

// a transcript's row, or null when its window holds no message or call: its counts, its waits, its test runs by
// `testCommand` (test-runs.mjs's), and whether its description file could not be read; its entries read as the counts
// take them (read-entry-facts.mjs)
function buildRun(transcript, timedEntries, testCommand) {
  const entries = readEntryFacts(timedEntries);
  if (!entries.some((facts) => facts.isMessageOrCall)) return null;
  const waits = transcript.isSession ? countWaits(entries) : countAgentWaits(entries);
  const { name, isUnreadable } = nameRun(transcript);
  return { name, path: transcript.path, ...countRun(entries), ...countHooksAndErrors(entries), ...readGreens(entries), waits,
    testRuns: findTestRuns(entries, testCommand), isSession: transcript.isSession, started: entries[0].time,
    isDescriptionUnreadable: isUnreadable };
}

// rows by start: each session first, then each agent in the order it began
const compareByStart = (a, b) => Number(b.isSession) - Number(a.isSession) || a.started - b.started;

// The table of retro `number`'s runs in `window` ({ from, to, sentence }), from the project at `root`'s transcripts, its
// config folder read from `env`, its test runs picked by `testCommand` (test-runs.mjs's): { table }, or { refused }
// saying why there is none.
export function buildSliceRunsTable(root, { number, window, testCommand }, env) {
  const { folder, refused } = findTranscriptFolder(root, env);
  if (refused) return { refused };
  const picked = pickTranscriptsToRead(folder, window);
  if (picked.refused) return { refused: picked.refused };
  const { transcripts, left, links, undated, unlisted } = picked;
  const runs = [];
  const cuts = { linesSkipped: 0, linesUnparsed: 0, transcriptsUnreadable: undated, foldersUnlisted: unlisted, transcriptsLeft: left,
    sessionsUnsearched: window.sessionsUnsearched ?? 0, linksNotRead: links, lineBytesCap: LINE_BYTES_CAP, transcriptCap: MAX_TRANSCRIPTS };
  for (const transcript of transcripts) {
    const { entries, skipped, unparsed, isUnreadable } = readEntriesIn(transcript.path, window);
    cuts.linesSkipped += skipped;
    cuts.linesUnparsed += unparsed;
    cuts.transcriptsUnreadable += Number(isUnreadable);
    runs.push(buildRun(transcript, entries, testCommand));
  }
  const kept = runs.filter(Boolean).sort(compareByStart);
  if (!kept.length) return { refused: `the window holds no message or call in the transcripts at ${folder}` };
  cuts.descriptionsUnreadable = kept.filter((run) => run.isDescriptionUnreadable).length;
  return { table: formatRunsTable(number, window, { runs: kept, cuts }) };
}
