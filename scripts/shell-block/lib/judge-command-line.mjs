// @level domain
// Roadkeeper — the Shell block's forbidden forms (skills/slice/references/briefing.md, Every brief): a command line's
// simple commands, each as shell-block-reading.mjs beside it reads it, judged to the kind of refusal its form earns;
// refusal-words.mjs beside it says each kind's words.

// the refusals' kinds, the judge's answer and the words' key
export const REFUSAL_KIND = Object.freeze({
  inlineProgram: "inline program", heredocProgram: "heredoc program", inPlaceRewrite: "in-place rewrite",
  showToOutput: "show to --output", chain: "chain", sleepingChain: "sleeping chain", gitChain: "git chain",
});

// One simple command judged: the refusal of its form, { kind, name }, or null when it is none of them. `command`:
// { name, source, stdinIsHeredoc, rewritesInPlace, showsFileToOutput }, `source` where an interpreter's program comes
// from ("inline", "stdin" or null).
function judgeCommand({ name, source, stdinIsHeredoc, rewritesInPlace, showsFileToOutput }) {
  if (source === "inline") return { kind: REFUSAL_KIND.inlineProgram, name };
  if (source && stdinIsHeredoc) return { kind: REFUSAL_KIND.heredocProgram, name };
  if (rewritesInPlace) return { kind: REFUSAL_KIND.inPlaceRewrite };
  if (showsFileToOutput) return { kind: REFUSAL_KIND.showToOutput };
  return null;
}

// A command line judged, its simple commands each read: its first command's refusal, else the chain's, a chain that
// sleeps refused as a wait; null when it is one command of no such form.
export function judgeCommandLine(commands) {
  for (const one of commands) {
    const refusal = judgeCommand(one);
    if (refusal) return refusal;
  }
  if (commands.length < 2) return null;
  if (commands.some((one) => one.isSleep)) return { kind: REFUSAL_KIND.sleepingChain };
  return { kind: commands.some((one) => one.isGit) ? REFUSAL_KIND.gitChain : REFUSAL_KIND.chain };
}
