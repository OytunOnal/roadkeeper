// @level main
// Roadkeeper — the Shell block's entry, its one interface: a command line's simple commands judged against the Shell
// block's forms. It wires each command's options read (lib/shell-block-reading.mjs, infrastructure) to the forms'
// judge (lib/judge-command-line.mjs, domain) and its refusal to its words (lib/refusal-words.mjs, presentation);
// everything under lib/ is private. Reads nothing, writes nothing.

import { judgeCommandLine } from "./lib/judge-command-line.mjs";
import { refusalWords } from "./lib/refusal-words.mjs";
import { readShellBlockCommand } from "./lib/shell-block-reading.mjs";

// A command line's simple commands ({ words, heredoc, fed } each, `shellCommands`' in scripts/_shell.mjs) judged: the
// words of the first command's form's refusal, else the chain's; null when it is one command of no such form.
export function judgeShellCommands(commands) {
  const refusal = judgeCommandLine(commands.map(readShellBlockCommand));
  return refusal && refusalWords(refusal);
}
