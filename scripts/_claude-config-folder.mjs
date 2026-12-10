// @level infrastructure
// Roadkeeper — Claude Code's config folder: CLAUDE_CONFIG_DIR in `env` when set, else the home's .claude. It names the
// folder only; its readers check what they read under it.

import { homedir } from "node:os";
import { join } from "node:path";

export function findClaudeConfigFolder(env) {
  return env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
}
