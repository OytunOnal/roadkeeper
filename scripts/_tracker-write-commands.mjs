// @level infrastructure
// Roadkeeper — gh's command lines that write to the tracker, as The Road's redraw reads them (scripts/road-redraw.mjs):
// an issue, a label, a milestone, a pull request that merges or closes. A command line is read as the shell reads it
// (shellCommands), so text inside quotes is a word, never a call; a gh reached through another program (`bash -c "…"`,
// xargs) is a word too.

import { readGhCommand } from "./_program-options.mjs";
import { shellCommands } from "./_shell.mjs";

// gh's commands that change what The Road draws, each with its subcommands that write
const WRITES = new Map([
  ["issue", new Set(["create", "edit", "close", "reopen", "comment", "delete", "transfer", "lock", "unlock", "pin", "unpin"])],
  ["label", new Set(["create", "edit", "delete", "clone"])],
  ["pr", new Set(["merge", "close", "reopen"])],
]);
const API_TARGET = /\b(milestones|issues|labels)\b/; // the REST paths holding what the page draws
const API_WRITE = new Set(["-f", "-F", "-X", "--field", "--raw-field", "--method", "--input"]); // gh api's options sending a body or a method

// Whether a simple command's words are a gh call writing to what The Road draws: a writing subcommand, or `gh api` on
// a path the page draws with a body or a method.
function isTrackerWrite(words) {
  const gh = readGhCommand(words);
  if (gh === null) return false;
  const [command, operand] = gh.positional; // operand: the subcommand, or api's path
  if (command !== "api") return Boolean(WRITES.get(command)?.has(operand));
  return API_TARGET.test(operand ?? "") && gh.options.some(([name]) => API_WRITE.has(name));
}

// Whether a shell command line, run by Bash or by PowerShell (`powershell`), holds a gh call writing to what The Road
// draws.
export function writesTracker(commandLine, { powershell = false } = {}) {
  return shellCommands(String(commandLine ?? ""), { powershell }).some(({ words }) => isTrackerWrite(words));
}
