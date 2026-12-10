#!/usr/bin/env node
// @level main
// Roadkeeper — the structure at commit (PreToolUse hook on Bash and PowerShell, scripts/hooks.json): a session's commit in
// a structured project carries a structure map drawn from its code.
//
// Acts on a command line that is one simple command (`shellCommands`, scripts/_shell.mjs), a `git commit`; a line of
// more than one is left alone, since shell-block refuses it and Claude Code runs both hooks at once. Finds the tree the
// commit acts on as the merge guard finds a git command's: under `-C`, `--git-dir`, `--work-tree`, and a GIT_DIR or
// GIT_WORK_TREE assignment before it (scripts/_landing-commands.mjs' placeAt). Acts only where that tree is the session's
// own project, the clone CLAUDE_PROJECT_DIR names (else the input's `cwd`, else the hook's own), its linked worktrees
// included, since it runs the tree's code before the commit is approved: a stranger's repository, cloned into the
// project or beside it, is left alone. Acts only where that tree holds a plain docs/roadkeeper/dependency-rules.md and
// its commands file, docs/roadkeeper/commands.json (project-tools' reader), names a stack the structure command reads,
// DRAWN_STACKS: a project of another stack, or with no commands file it can read, is left alone. A
// commit that commits nothing (`--dry-run`, `--help`, `-h`) runs nothing; one staging files itself (`-a`, `--all`, `-o`,
// `--only`, `-i`, `--include`, `-p`, `--patch`, `--interactive`, `--pathspec-from-file`, paths) is refused.
// For a plain commit or `--amend`: when a staged name (`git diff --cached --name-only --no-renames -z`) is the rules or a
// path the map covers (a source file, or a file under a module structure.json records: the structure module's
// mapCoverage), it refuses while `git status --porcelain=v1 -z --untracked-files=all` shows such a path unstaged or
// untracked, counted; else it runs Roadkeeper's structure command (scripts/structure.mjs) in that tree, which borrows the
// main checkout's install in a linked worktree with none, then stages structure.json there with `git add`, and passes
// the commit (exit 0) with one line of fixed words for the session. A staged set touching neither runs nothing.
// Refuses (exit 2, one line on stderr, its step first) too when git cannot list the staged or left-out names, the
// structure command fails or runs past DRAW_TIMEOUT, or git cannot stage the map.
// Reads: its call through `runShellHook` (_hook.mjs), which bounds the input; the tree's structure files through the
// structure module; git's staged and left-out names, git an argument list found on the PATH's absolute folders. Writes: the tree's
// docs/roadkeeper/structure.json, through the structure command, and its entry in the index. Its messages carry fixed words
// and numbers only: the command's output is dropped. Silent for any other command or tool, and where it finds no tree or
// no rules.

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { git } from "./_git.mjs";
import { hookMessage, runShellHook } from "./_hook.mjs";
import { placeAt } from "./_landing-commands.mjs";
import { readGitCommand } from "./_program-options.mjs";

const HOOK = "structure-at-commit"; // the hook's name, opening each line it says
const STRUCTURE_COMMAND = fileURLToPath(new URL("./structure.mjs", import.meta.url)); // Roadkeeper's own, beside this hook
// the structure command as a refusal names it: in fixed words, since its path holds the user's home folder
const STRUCTURE_STEP = "node <roadkeeper>/scripts/structure.mjs";
// milliseconds the structure command may take: under the hook's 120 s in hooks.json, so a slow draw refuses with its
// step; it took 2.6 s to about 6 s on the projects measured
const DRAW_TIMEOUT = 100000;
// the line after a redraw: the commit holds one file more than the session staged
const REDRAWN = "docs/roadkeeper/structure.json redrawn from the working tree and staged; the commit carries it";
const IN_TREE = "in the tree being committed"; // where each refusal's step runs: the tree's path is never said
const AGAIN = "then commit again"; // each refusal's step ends on the commit retried
const DRAWN_STACKS = ["js-ts", "python"]; // the commands file's stacks whose code scripts/structure.mjs reads
// the refusal of a commit staging files itself: git stages them after the map was drawn
const STAGES_ITSELF = "stage the files with `git add`, then run `git commit` with no `-a`, `-i`, `-o`, `-p` or paths " +
  `${IN_TREE}; a commit staging files itself would leave docs/roadkeeper/structure.json drawn without them`;

// git commit's short options whose value, when none is attached, is the next word
const VALUED_SHORT = new Set(["m", "F", "c", "C", "t"]);
// git commit's short options whose value may only be attached: the rest of their word
const ATTACHED_SHORT = new Set(["S", "u"]);
// git commit's long options whose value, when none is attached, is the next word
const VALUED_LONG = new Set(["--message", "--file", "--reuse-message", "--reedit-message", "--fixup", "--squash",
  "--author", "--date", "--template", "--cleanup", "--trailer", "--pathspec-from-file"]);
// the short options read by their long names below
const LONG_NAMES = new Map([["a", "--all"], ["o", "--only"], ["i", "--include"], ["p", "--patch"], ["h", "--help"]]);
const NO_COMMIT_OPTIONS = ["--dry-run", "--help"]; // options with which git commit commits nothing
// options with which it stages files itself
const STAGING_OPTIONS = ["--all", "--only", "--include", "--patch", "--interactive", "--pathspec-from-file"];
// what a simple command is to the hook (commitKind): each kind acted on its own way
const KIND = Object.freeze({
  notCommit: "not a git commit", commitsNothing: "commits nothing", stagesItself: "stages files itself", plain: "plain" });

// A simple command's git commit, as readGitCommand reads it: { at, where, rest }; null when it is none.
function commitCommand(words) {
  const found = readGitCommand(words);
  return found && found.command === "commit" ? found : null;
}

// One word of bundled short options (`-am`) read: { names, skip }, the options it gives, each by its long name where it
// has one, and 1 when the next word is the last one's value, else 0.
function readShortOptions(word) {
  const names = [];
  for (let k = 1; k < word.length; k++) {
    const letter = word[k];
    names.push(LONG_NAMES.get(letter) ?? `-${letter}`);
    if (VALUED_SHORT.has(letter)) return { names, skip: k === word.length - 1 ? 1 : 0 };
    if (ATTACHED_SHORT.has(letter)) break;
  }
  return { names, skip: 0 };
}

// A git commit's words after `commit` read: { names, paths }, the option names it gives, and whether it names a path.
function readCommitWords(rest) {
  const names = new Set();
  let paths = false;
  for (let k = 0; k < rest.length; k++) {
    const word = rest[k];
    if (word === "--") return { names, paths: paths || k + 1 < rest.length };
    if (!word.startsWith("-") || word === "-") { paths = true; continue; }
    if (!word.startsWith("--")) {
      const short = readShortOptions(word);
      for (const name of short.names) names.add(name);
      k += short.skip;
      continue;
    }
    const name = word.split("=")[0];
    names.add(name);
    if (name === word && VALUED_LONG.has(name)) k++;
  }
  return { names, paths };
}

// The KIND of `commit`, commitCommand's: notCommit for none; commitsNothing (`--dry-run`, `--help`, `-h`); stagesItself
// when git stages files after the hook ran (`-a`, `-o`, `-i`, `-p`, `--interactive`, paths); else plain.
function commitKind(commit) {
  if (!commit) return KIND.notCommit;
  const { names, paths } = readCommitWords(commit.rest);
  if (NO_COMMIT_OPTIONS.some((name) => names.has(name))) return KIND.commitsNothing;
  return paths || STAGING_OPTIONS.some((name) => names.has(name)) ? KIND.stagesItself : KIND.plain;
}

// The names the index of the repository `repo` ({ cwd, opts }, placeOf's) changes from HEAD, both sides of a rename;
// null when git cannot say them.
function stagedNames(repo) {
  try {
    return git([...repo.opts, "diff", "--cached", "--name-only", "--no-renames", "-z"], repo.cwd).split("\0").filter(Boolean);
  } catch { return null; }
}

// `git status --porcelain=v1 -z --untracked-files=all` of the repository `repo`, as git() trims it; null when git
// cannot say it.
function readStatus(repo) {
  try {
    return git([...repo.opts, "status", "--porcelain=v1", "-z", "--untracked-files=all"], repo.cwd);
  } catch { return null; }
}

// The paths readStatus' `listed` shows unstaged or untracked, a rename's or copy's new path.
function parseLeftOut(listed) {
  const entries = listed.split("\0");
  const names = [];
  for (let k = 0; k < entries.length; k++) {
    if (!entries[k]) continue; // the empty field after the last entry's NUL
    // each entry is `XY path`; git()'s trim took the first entry's blank X when its change is unstaged alone
    const entry = entries[k][2] === " " ? entries[k] : ` ${entries[k]}`;
    if (/[RC]/.test(entry.slice(0, 2))) k++; // a rename's or copy's source path is the next field
    if (entry[1] !== " ") names.push(entry.slice(3));
  }
  return names;
}

// The refusal saying to run `command` in the tree being committed and fix what it says, then `cause`.
const sayRunAndFix = (command, cause) => `run \`${command}\` ${IN_TREE} and fix what it says, ${AGAIN}; ${cause}`;

// The structure command run in the tree at `root`, its output dropped: null when it passed, else the words saying how it
// failed.
function drawMap(root) {
  try {
    execFileSync(process.execPath, [STRUCTURE_COMMAND], { cwd: root, timeout: DRAW_TIMEOUT, stdio: "ignore", windowsHide: true });
    return null;
  } catch (e) {
    return typeof e.status === "number" ? `failed (exit ${e.status})` : `ran past ${DRAW_TIMEOUT / 1000} s`;
  }
}

// The map at `path` staged in the repository `repo`: whether git staged it.
function stageMap(repo, path) {
  try { git([...repo.opts, "add", "--", path], repo.cwd); return true; } catch { return false; }
}

// The map redrawn and staged in the tree a plain commit acts on (`place`, placeAt's), when a staged name touches it and
// none it covers is left out: { refusal } or { redrawn }, either missing when the commit got neither. `structure`, the
// structure module's entry; `covers`, its mapCoverage of the tree.
function redrawForCommit(structure, { root, repo }, covers) {
  const touches = (name) => name === structure.RULES_FILE || covers(name);
  const names = stagedNames(repo);
  if (!names) return { refusal: sayRunAndFix("git diff --cached --name-only", "git could not list the staged files") };
  if (!names.some(touches)) return {};
  const listed = readStatus(repo);
  if (listed === null) return { refusal: sayRunAndFix("git status", "git could not list the files left out") };
  const count = parseLeftOut(listed).filter(touches).length;
  if (count) {
    return { refusal: `for each file the map covers that \`git status --short --untracked-files=all\` lists ${IN_TREE}, \`git add\` it to commit it too, or move it out of the project, ${AGAIN}; files unstaged or untracked: ${count}, so ${structure.MAP_FILE} was not redrawn` };
  }
  const failed = drawMap(root);
  if (failed) {
    return { refusal: sayRunAndFix(STRUCTURE_STEP, `the structure command ${failed}, so ${structure.MAP_FILE} was not redrawn`) };
  }
  if (!stageMap(repo, join(root, structure.MAP_FILE))) {
    return { refusal: `run \`git add -- ${structure.MAP_FILE}\` ${IN_TREE}, ${AGAIN}; git could not stage the redrawn map` };
  }
  return { redrawn: true };
}

// A command line that is one git commit, its map redrawn: { refusal } or { redrawn }, either missing when it got
// neither. A line of more than one simple command is left alone (shell-block, run beside this hook, refuses it), and so
// is a commit that commits nothing; a commit staging files itself is refused in a structured tree; a plain one goes to
// redrawForCommit.
async function redrawForCommandLine({ commands, cwd }) {
  const commit = commands.length === 1 ? commitCommand(commands[0].words) : null;
  const kind = commitKind(commit);
  if (kind === KIND.notCommit || kind === KIND.commitsNothing) return {};
  // loaded only for a commit: every other call stays fast
  const [structure, tools] = await Promise.all([import("./structure/structure.mjs"), import("./project-tools/project-tools.mjs")]);
  const place = placeAt(cwd, commit.at, commit.where);
  const project = process.env.CLAUDE_PROJECT_DIR || cwd; // Claude Code's project folder, which every hook gets
  const ours = place.root && tools.sameClone(place.root, project);
  const drawn = ours && DRAWN_STACKS.includes(tools.readStack(place.root));
  const covers = drawn ? structure.mapCoverage(place.root) : null;
  if (!covers) return {};
  return kind === KIND.stagesItself ? { refusal: STAGES_ITSELF } : redrawForCommit(structure, place, covers);
}

// The hook run: its exit code, the line saying the map was redrawn written for the session when it was.
async function main() {
  let redrawn = false;
  const code = await runShellHook(HOOK, async (call) => {
    const answer = await redrawForCommandLine(call);
    redrawn = Boolean(answer.redrawn);
    return answer.refusal ?? null;
  }, { scopesItself: true });
  if (code === 0 && redrawn) {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: hookMessage(HOOK, REDRAWN) } }) + "\n");
  }
  return code;
}

process.exitCode = await main();
