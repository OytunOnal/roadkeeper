// @level infrastructure
// Roadkeeper — gh's failures read: the kind of a failed call (FAILURE_KIND, scripts/_tracker-failure-kinds.mjs) from
// what `gh` threw, its exit and its own words, and the first line it said, as a stranger's line shows. Reads only the
// error it is given.

import { shownName } from "../../_text.mjs";
import { FAILURE_KIND, isFailureKind } from "../../_tracker-failure-kinds.mjs";

// the first line `gh` said about its failure, as a stranger's line shows (shownName): its controls replaced, cut
export const ghError = (e) => {
  const said = String((e && (e.stderr || e.message)) || "gh failed").split("\n").map((l) => l.trim()).find(Boolean) || "gh failed";
  return shownName(said);
};

const GH_AUTH_EXIT = 4; // gh's exit when it holds no login
// what gh says when no git remote of the checkout is on a GitHub host it knows; its line names `gh auth login` too
const NOT_ON_GITHUB = /none of the git remotes configured for this repository/;
// what gh says when it is refused its login, or holds none
const SIGNED_OUT = /gh auth login|\bHTTP 401\b/;
// what gh says when no answer came: a server's error answer, a connection failed or broken off by GitHub (its HTTP/2
// stream cancelled), or gh's own wait timed out
const NO_ANSWER = /\bHTTP 5\d\d\b|error connecting to|dial tcp|no such host|connection (?:refused|reset)|i\/o timeout|TLS handshake timeout|Client\.Timeout|deadline exceeded|stream error: stream ID \d+; CANCEL/i;
// what gh says when GitHub limits its reads: HTTP 429, and a 403's "API rate limit exceeded" or "secondary rate limit",
// as gh's client ("HTTP 403: ...") and `gh api` ("gh: ... (HTTP 403)") print them; GraphQL's "API rate limit already
// exceeded"; gh's own "GitHub API rate limit exceeded" and "rate limited"
const RATE_LIMITED = /\bHTTP 429\b|\brate limit(?:ed)?\b/i;
// what gh says when GitHub holds nothing at the address read
const NOT_FOUND = /\bHTTP 404\b/;

// The kind of a failed read (FAILURE_KIND): the kind an incomplete list was thrown with (incomplete); else, from what
// `gh` threw, no git remote on GitHub, not signed in, gh missing (no program to run), out of time (the read stopped
// waiting: ETIMEDOUT, from its own budget or a call's timeout), rate limited, not found (a 404, only for a read naming
// one issue, the option `namesIssue`), no answer (a server's error answer, a failed or broken-off connection, gh's own
// timeout), or other.
export function classifyFailure(error, { namesIssue = false } = {}) {
  const thrown = error || {};
  if (isFailureKind(thrown.kind)) return thrown.kind;
  const said = `${thrown.stderr || ""}\n${thrown.message || ""}`;
  if (NOT_ON_GITHUB.test(said)) return FAILURE_KIND.notOnGitHub;
  if (thrown.status === GH_AUTH_EXIT || SIGNED_OUT.test(said)) return FAILURE_KIND.notSignedIn;
  if (thrown.code === "ENOENT") return FAILURE_KIND.ghMissing;
  if (thrown.code === "ETIMEDOUT") return FAILURE_KIND.outOfTime;
  if (RATE_LIMITED.test(said)) return FAILURE_KIND.rateLimited;
  if (namesIssue && NOT_FOUND.test(said)) return FAILURE_KIND.notFound;
  return NO_ANSWER.test(said) ? FAILURE_KIND.noAnswer : FAILURE_KIND.other;
}

// the kinds of a failed call a second read may clear
const CLEARED_BY_READING_AGAIN = new Set([FAILURE_KIND.noAnswer, FAILURE_KIND.outOfTime]);

// whether a failed call's kind (classifyFailure) is one a second read may clear: no answer, or the call out of time
export const isClearedByReadingAgain = (error) => CLEARED_BY_READING_AGAIN.has(classifyFailure(error));
