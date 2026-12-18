// @level infrastructure
// Roadkeeper — the transcripts module's entry: Claude Code's transcripts of a project, their folder (lib/transcript-folder.mjs),
// their list (lib/list-transcripts.mjs), a transcript's entries in a window (lib/read-entries-in.mjs), an entry's parts
// (lib/entry-parts.mjs), an entry's facts (lib/read-entry-facts.mjs), and the session whose call matched. Reads, read-only, only the project's transcript folder under Claude Code's config folder, as
// plain files with no link on the way from the config folder (CODING_STANDARDS.md's Security); at most MAX_TRANSCRIPTS
// transcripts are picked for a window, listed as sessions or listed as a session's agents, the most recently written,
// and a line over the lines' cap is skipped unparsed.

import { findTranscriptFolder } from "./lib/transcript-folder.mjs";
import { listSessionAgents, listTranscripts, readLastWritten } from "./lib/list-transcripts.mjs";
import { readEntriesIn } from "./lib/read-entries-in.mjs";

export { findTranscriptFolder, readEntriesIn };
export { nameRun } from "./lib/list-transcripts.mjs";
export { findToolCalls, findToolResults, readResultText } from "./lib/entry-parts.mjs";
export { isTypedByOwner, readEntryFacts } from "./lib/read-entry-facts.mjs";

export const MAX_TRANSCRIPTS = 5000; // transcripts read: Roadkeeper's own folder held 2,087 on 2026-11-19

// Of `transcripts`, those written since `since`, the most recently written first, at most MAX_TRANSCRIPTS: { kept,
// left, undated }, `left` the count over the cap, `undated` the count whose date cannot be read, none kept.
function keepNewestSince(transcripts, since) {
  const dated = transcripts.map((t) => ({ ...t, written: readLastWritten(t.path) }));
  const written = dated.filter((t) => t.written !== null && t.written >= since).sort((a, b) => b.written - a.written);
  return { kept: written.slice(0, MAX_TRANSCRIPTS), left: Math.max(0, written.length - MAX_TRANSCRIPTS),
    undated: dated.filter((t) => t.written === null).length };
}

// The session transcripts in the project at `root`'s transcript folder, its config folder read from `env`, written
// since `since`, the most recently written first, at most MAX_TRANSCRIPTS: { sessions, left }, `left` the count over
// the cap; or { refused } when the folder is missing, reached through a link or cannot be listed.
export function listSessionsWrittenSince(root, env, since) {
  const { folder, refused } = findTranscriptFolder(root, env);
  if (refused) return { refused };
  const listed = listTranscripts(folder);
  if (listed.refused) return { refused: listed.refused };
  const { kept, left } = keepNewestSince(listed.transcripts.filter((t) => t.isSession), since);
  return { sessions: kept, left };
}

// The agents' transcripts of `session` (one listSessionsWrittenSince gives) written since `since`, the most recently
// written first, at most MAX_TRANSCRIPTS: { agents, left, links, isUnlisted }, `left` the count over the cap, `links`
// the count of links not read, `isUnlisted` whether its subagents folder could not be listed.
export function listAgentsWrittenSince(session, since) {
  const { transcripts, links, isUnlisted } = listSessionAgents(session.path);
  const { kept, left } = keepNewestSince(transcripts, since);
  return { agents: kept, left, links, isUnlisted };
}

// The latest match among `sessions`: each session's entries in `searched` ({ from, to }, milliseconds) are handed to
// `match`, which answers { called, … } for the session's matching call, or null; the answer with the latest `called`,
// with its `transcript`; null when no session holds a match.
export function findLatestMatchingSession(sessions, searched, match) {
  let found = null;
  for (const transcript of sessions) {
    const own = match(readEntriesIn(transcript.path, searched).entries);
    const isLatestCall = own !== null && (found === null || own.called > found.called);
    if (isLatestCall) found = { ...own, transcript };
  }
  return found;
}

// The transcripts in `folder` to read for `window`, the most recently written first, the count left over the cap, the
// count of links not read, of transcripts whose date cannot be read and of folders not listed; { refused } when the
// folder itself cannot be listed. A transcript last written before the window starts holds nothing in it, and is never
// opened.
export function pickTranscriptsToRead(folder, window) {
  const { transcripts, links, unlisted, refused } = listTranscripts(folder);
  if (refused) return { refused };
  const { kept, left, undated } = keepNewestSince(transcripts, window.from);
  return { transcripts: kept, left, links, undated, unlisted };
}
