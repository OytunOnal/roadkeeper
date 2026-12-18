// @level infrastructure
// Roadkeeper — a shell call's command line read as its simple commands (scripts/_shell.mjs's shellCommands), in the
// shell of the tool that ran it: PowerShell's for a PowerShell call, else Bash's.

import { shellCommands } from "../../_shell.mjs";

const POWERSHELL = "PowerShell"; // the tool running its command line in PowerShell (read-entry-facts.mjs's shell)

// The simple commands ({ words, heredoc, fed }) of `call` ({ command, shell }, read-entry-facts.mjs's), its command a
// line its tool ran.
export const readCallCommands = (call) => shellCommands(call.command, { powershell: call.shell === POWERSHELL });
