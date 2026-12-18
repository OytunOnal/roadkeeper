// @level presentation
// Roadkeeper — what a tracker read says to a person: a failed read's kind (scripts/_tracker-failure-kinds.mjs) in the
// same plain words wherever it is said, its step first (describeFailure), The Road's page (scripts/road/page/page.mjs)
// among them, and a command's line adding gh's own unless gh's would mislead (describeCommandFailure); and which
// snapshot a read that is not live read.

import { FAILURE_KIND } from "./_tracker-failure-kinds.mjs";

export const RUN_AGAIN = "run it again in a few minutes"; // a command's step for a failed read that passes on its own

// What a failed read says, by its kind: its step, then what was found, each the words for the issue read ({ number,
// repository }, null when the read named none); a command in backticks; no text of `gh`'s. The kinds that pass on their
// own (READ_AGAIN_KINDS) say what was found alone, and their caller gives the step. Not found's words name the issue
// read and its repository.
const FAILURE_WORDS = new Map([
  [FAILURE_KIND.notFound, ({ number, repository }) => `check the number: issue #${number} is not on ${repository}`],
  [FAILURE_KIND.noAnswer, () => "GitHub did not answer"],
  [FAILURE_KIND.outOfTime, () => "the tracker read ran out of time"],
  [FAILURE_KIND.notSignedIn, () => "run `gh auth login`: gh is not signed in to GitHub"],
  [FAILURE_KIND.notOnGitHub, () => "add the project's GitHub repository as a remote: in the project's folder, run "
    + "`git remote add github https://github.com/<owner>/<repo>.git`: its remote is not on GitHub, so its issues could "
    + "not be read"],
  [FAILURE_KIND.ghMissing, () => "install gh, then run `gh auth login`: gh is not installed"],
  [FAILURE_KIND.rateLimited, () => "wait up to an hour: GitHub is limiting reads for now"],
  [FAILURE_KIND.other, () => "run `gh issue list` to read GitHub's own words: GitHub refused the tracker read"],
  [FAILURE_KIND.incompleteIssues, () => "GitHub's list of issues came back incomplete"],
  [FAILURE_KIND.incompleteMilestones, () => "GitHub's list of milestones came back incomplete"],
]);

// the kinds whose gh line misleads: a remote not on GitHub, which gh sends to `gh auth login`, not the step
const GH_LINE_MISLEADS = new Set([FAILURE_KIND.notOnGitHub]);

// the kinds a read made again clears, said with their caller's step
const READ_AGAIN_KINDS = new Set([FAILURE_KIND.noAnswer, FAILURE_KIND.outOfTime, FAILURE_KIND.incompleteIssues,
  FAILURE_KIND.incompleteMilestones]);

// The words of a failed read's kind: a kind that passes on its own opens with `again`, the caller's step for reading
// again; not found's are for `issue` ({ number, repository }, the issue read). A kind with no words, one passing on its
// own with no `again`, or not found with no issue, is a state no caller gives, and throws.
export function describeFailure(kind, { again = null, issue = null } = {}) {
  if (!FAILURE_WORDS.has(kind)) throw new Error(`no words for the failed read's kind: ${kind}`);
  if (kind === FAILURE_KIND.notFound && !issue) throw new Error(`no issue named for the failed read's kind: ${kind}`);
  const words = FAILURE_WORDS.get(kind)(issue);
  if (!READ_AGAIN_KINDS.has(kind)) return words;
  if (!again) throw new Error(`no step given for the failed read's kind: ${kind}`);
  return `${again}: ${words}`;
}

// A command's words for its failed read `tracker` (scripts/tracker/tracker.mjs, readTracker's result): its kind's words, a
// kind passing on its own opening with RUN_AGAIN, then gh's own first line, as the read cut it, but for a kind whose
// gh line misleads (GH_LINE_MISLEADS).
export function describeCommandFailure(tracker) {
  const failureWords = describeFailure(tracker.failure, { again: RUN_AGAIN });
  return GH_LINE_MISLEADS.has(tracker.failure) ? failureWords : `${failureWords} (gh: ${tracker.error})`;
}

// Which snapshot a read that is not live read, in the words a command prints.
export const snapshotSource = (tracker) => (tracker.fromMainCheckout ? "the main checkout's snapshot" : "the snapshot");
