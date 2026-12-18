// @level infrastructure
// Roadkeeper — the issues a shell call adds the `active` label to with `gh issue edit … --add-label`, its command line
// read in its tool's shell (read-call-commands.mjs), so a gh named inside quotes adds no label.

import { ACTIVE_LABEL } from "../../_milestones.mjs";
import { readGhCommand } from "../../_program-options.mjs";
import { readCallCommands } from "./read-call-commands.mjs";

const ADD_LABEL = "--add-label"; // gh issue edit's option adding labels, a comma-separated list
// an issue gh issue edit names, by its number; a word opening with `#` starts a comment in both shells, so names none
const ISSUE = /^(\d{1,9})$/;

// The issues, by number, one simple command's words add `active` to.
function findIssuesLabelledInCommand(words) {
  const gh = readGhCommand(words);
  if (gh === null) return [];
  const [command, subcommand, ...operands] = gh.positional;
  const labels = gh.options.filter(([option]) => option === ADD_LABEL).flatMap(([, list]) => list.split(","));
  const isActiveAdded = command === "issue" && subcommand === "edit" && labels.some((label) => label.trim() === ACTIVE_LABEL);
  return isActiveAdded ? operands.map((word) => ISSUE.exec(word)).filter(Boolean).map((issue) => Number(issue[1])) : [];
}

// The issues, by number, a shell call ({ command, shell }, read-entry-facts.mjs's) adds `active` to; none for a call
// with no command.
export const findIssuesLabelled = (call) => (call.command === null ? []
  : readCallCommands(call).flatMap(({ words }) => findIssuesLabelledInCommand(words)));
