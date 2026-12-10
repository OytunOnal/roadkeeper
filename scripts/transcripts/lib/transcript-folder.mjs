// @level infrastructure
// Roadkeeper — Claude Code's transcript folder for a project: the one folder outside the root a transcript is read
// from. It reads only whether the folder is there and how it is reached; a folder missing, or reached from the config
// folder through a link, is refused.

import { join } from "node:path";
import { findClaudeConfigFolder } from "../../_claude-config-folder.mjs";
import { isPlainDir, lexists, realPath } from "../../_files.mjs";
import { mainCheckout } from "../../_git.mjs";

// The project's transcript folder: under Claude Code's config folder (CLAUDE_CONFIG_DIR in `env`, else ~/.claude),
// projects/ and the path of the project's main checkout, every character but a letter or a digit as `-`, as Claude
// Code names it. { folder, config }, config the config folder, or { refused } when it is missing or reached from the
// config folder through a link.
export function findTranscriptFolder(root, env) {
  const config = findClaudeConfigFolder(env);
  const project = realPath(mainCheckout(root) || root);
  const folder = join(config, "projects", project.replace(/[^A-Za-z0-9]/g, "-"));
  if (!lexists(folder)) return { refused: `no transcript folder at ${folder}` };
  if (!isPlainDir(config, folder)) return { refused: `the transcript folder ${folder} is reached through a link, or is no folder` };
  return { folder, config };
}
