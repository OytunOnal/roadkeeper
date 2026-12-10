// @level infrastructure
// Roadkeeper — what the landing check and a green's rerun ask git of the remote's default branch: its remote-tracking
// ref ("" when the clone holds none or git fails; an answer git gave kept for the process's life), whether it already
// holds a commit, and the merge base with it; and the plugin's green a landing refusal names.

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { git, gitWithin } from "../../_git.mjs";
import { listingLimit } from "./commit-tree.mjs";

const GREEN = fileURLToPath(new URL("../../green.mjs", import.meta.url)); // the plugin's green, which a refusal names
// what every refusal ends on: the plugin's green and where to run it
export const RUN_GREEN = `run \`node "${GREEN}"\` in the worktree holding it, then try again`;

// the exit code of git saying no: `check-ref-format` refusing a name, `rev-parse --verify -q` finding no ref
const SAID_NO = 1;
// the worktree's folder as the system spells it and the ref asked → remoteHome's answer, for this process's life
const keptRemoteHomes = new Map();

// One git answer in the worktree: "" when git says no (SAID_NO), null when git fails otherwise (not run, timed out).
function askOrNull(root, args) {
  try { return git(args, root); } catch (e) { return e.status === SAID_NO ? "" : null; }
}

// remoteHome's answer asked of git: the ref, "" when git says the name can hold none or the clone holds none, null when
// git failed.
function askRemoteHome(root, ref) {
  const printed = askOrNull(root, ["check-ref-format", "--print", ref]);
  if (printed !== ref) return printed === null ? null : "";
  const held = askOrNull(root, ["rev-parse", "--verify", "-q", ref]);
  if (held === null) return null;
  return held ? ref : "";
}

// The remote-tracking ref of the remote `remote`'s default branch `home`, or "" when the remote's name can hold none, the
// clone holds none, or git fails. Asked once a process for each worktree and ref; a failure is never kept.
export function remoteHome(root, remote, home) {
  if (!remote) return "";
  const ref = `refs/remotes/${remote}/${home}`;
  const key = `${resolve(root)}\n${ref}`;
  if (keptRemoteHomes.has(key)) return keptRemoteHomes.get(key);
  const said = askRemoteHome(root, ref);
  if (said === null) return "";
  keptRemoteHomes.set(key, said);
  return said;
}

// Whether the remote-tracking ref already holds the commit: it has landed before. The walk grows with the history, under
// git's fixed GIT_TIMEOUT: measured at 3.5 microseconds a small commit without a commit-graph, twice that allowed for real
// ones, it reaches the limit only past about 1.4 million commits; a call that times out reads as not held, so only an unstamped commit the remote holds is then refused.
export const remoteHolds = (root, ref, commit) => { try { git(["merge-base", "--is-ancestor", commit, ref], root); return true; } catch { return false; } };

// The merge base of the ref `ref` and HEAD in the worktree at `root`, bounded as a git listing (listingLimit); "" when
// git cannot say.
export function mergeBase(root, ref) {
  try { return gitWithin(["merge-base", ref, "HEAD"], root, { timeout: listingLimit(root) }); } catch { return ""; }
}
