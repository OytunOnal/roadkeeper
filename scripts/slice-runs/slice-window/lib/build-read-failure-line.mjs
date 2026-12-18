// @level presentation
// Roadkeeper — what a failed read of the slice window from the tracker stops the retro's count with.

import { isFailureKind } from "../../../_tracker-failure-kinds.mjs";
import { RUN_AGAIN, describeFailure } from "../../../_tracker-words.mjs";

// What a failed tracker read `error` stops the command with: an error carrying a tracker failure kind in the shared
// failure words, its step first (describeFailure); any other error, a fault of the window's own code, by its own
// message.
export function buildReadFailureLine(error) {
  if (!isFailureKind(error?.kind)) return `the tracker could not be read (${error?.message ?? String(error)})`;
  return describeFailure(error.kind, { again: RUN_AGAIN, issue: error.issue });
}
