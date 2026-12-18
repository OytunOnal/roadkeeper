// @level presentation
// Roadkeeper — the Shell block's refusals in fixed words, each opening with the form that works: a refusal of
// judge-command-line.mjs beside it, { kind, name }, said; `name` is the interpreter's, read from the command line.

import { REFUSAL_KIND } from "./judge-command-line.mjs";

const SCRIPT_FILE_REMEDY = "write the script to a file, then run the file"; // the form that works for an interpreter's program
const ONE_COMMAND = "run each command as a call of its own, with nothing chained to it (`&&`, `||`, `;`, `&`, `|`, " // a chain's refusal
  + "`$( )`, backticks, a subshell)";
const NOTICE_WAIT_REMEDY = "wait for a background run's notice: end your turn, then read the run's output file once when " // a chain that sleeps: a poll
  + "the notice comes; a loop or `sleep` polls it";
const GIT_COMMIT_HINT = "; for a long message, `git commit -F <file>`"; // said when a chained command is git
const SED_IN_PLACE = "edit the file with Edit, or write a script file: sed -i rewrites a file in place"; // sed -i's refusal
const SHOW_TO_OUTPUT = "write the file in Bash with `git show <rev>:./<path> > <file>`, `<path>` from the current folder: " // its refusal
  + "`--output` leaves that file empty and prints the file here, and without `./` Git Bash reads a `<rev>` holding `/` "
  + "as a path"; // in Bash, since PowerShell's `>` re-encodes the file

// each refusal's kind, its words for the refusal
const WORDS_BY_KIND = new Map([
  [REFUSAL_KIND.inlineProgram, ({ name }) => `${SCRIPT_FILE_REMEDY}: ${name} is given its program inline`],
  [REFUSAL_KIND.heredocProgram, ({ name }) => `${SCRIPT_FILE_REMEDY}: ${name} reads its program from a heredoc or here-string`],
  [REFUSAL_KIND.inPlaceRewrite, () => SED_IN_PLACE],
  [REFUSAL_KIND.showToOutput, () => SHOW_TO_OUTPUT],
  [REFUSAL_KIND.chain, () => ONE_COMMAND],
  [REFUSAL_KIND.sleepingChain, () => NOTICE_WAIT_REMEDY],
  [REFUSAL_KIND.gitChain, () => ONE_COMMAND + GIT_COMMIT_HINT],
]);

// A refusal's words; a kind with no words throws, naming it.
export function refusalWords(refusal) {
  const words = WORDS_BY_KIND.get(refusal.kind);
  if (!words) throw new Error(`shell-block: no words for the refusal kind ${refusal.kind}`);
  return words(refusal);
}
