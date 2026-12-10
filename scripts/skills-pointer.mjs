#!/usr/bin/env node
// @level main
// Roadkeeper — the skills pointer.
//
// In a project with docs/roadkeeper/, says LINE so a session whose context was just emptied or compacted works from the
// skill files; while the project has no commands file, docs/roadkeeper/commands.json, SETUP_LINE after it, so the session
// opens a slice that sets up Roadkeeper's tools; then, while Claude Code does not run Matt Pocock's skills as his
// enabled plugin, SWITCH_LINE, and while copies of the plugin's skills sit in the config folder's skills/, the copies line
// (composeCopiesLine).
// The lines go to the session only (additionalContext). Reads the hook's input and finds the project's root from the
// filesystem alone: it reads no tracker and runs no program, so it answers within the hook's timeout with no PATH. Said
// on any branch. Silent outside a Roadkeeper project. Always exits 0.
//
// Outside the project it reads, read-only, in Claude Code's config folder (CLAUDE_CONFIG_DIR, else the home's .claude):
// plugins/installed_plugins.json, settings.json, the plugin's .claude-plugin/plugin.json in the install folder the record
// names, and the names in skills/; each a plain file under FILE_CAP, or a plain folder, with no link on the way from the
// config folder, and the install folder inside it. What it cannot read draws a fixed-words line saying so, never a
// switch line on a guess. Only fixed words and a count reach the session: no path, plugin or skill name from outside.

import { lstatSync, opendirSync } from "node:fs";
import { basename, join } from "node:path";
import { findClaudeConfigFolder } from "./_claude-config-folder.mjs";
import { noLinkOnTheWay, pathFrom, readPlainFile } from "./_files.mjs";
import { projectRecordsOrNull, readInput } from "./_hook.mjs";

// fixed words only: the skills open by name, so no path, and with it no home folder, reaches the session
const LINE = "This project runs on Roadkeeper: open the Roadkeeper skill the current work follows with the Skill tool "
  + "(`roadkeeper:slice`, `roadkeeper:steward`) and work its steps from the file.";
// fixed words too: the reference is named inside the skill's folder, which the session sees once the skill opens
const SETUP_LINE = "Roadkeeper's tools are not set up here: this project has no `docs/roadkeeper/commands.json`. Open a slice of "
  + "its own for the setup, which follows `references/project-tools.md` in the `roadkeeper:slice` skill's folder; a running "
  + "slice goes on without it.";
// the commands file's name in docs/roadkeeper/ (the project tools' COMMANDS_FILE): their entry loads in about three bare node
// starts, past this hook's budget
const COMMANDS = "commands.json";

// the plugin Roadkeeper's skills call by full name (docs/adr/0012); its record's key is `<name>@<marketplace>`
const PLUGIN_NAME = "mattpocock-skills";
// the plugin's record key, as the user's commands name it: its official marketplace
const PLUGIN = `${PLUGIN_NAME}@claude-plugins-official`;
// kilobytes of each config file read: the owner's install record is 2,246 bytes and settings 5,337, so about fifty times both
const FILE_CAP_KB = 256;
// the cap in bytes, as the read takes it
const FILE_CAP = FILE_CAP_KB * 1024;
// fixed words: the user's step while the plugin is not installed or is disabled
const SWITCH_LINE = "Tell the user to switch to Matt Pocock's skills as his plugin, which Roadkeeper's skills call by full name: "
  + `run \`claude plugin install ${PLUGIN}\`, then \`claude plugin enable ${PLUGIN}\`, remove the copies of his skills `
  + "from `skills/` in Claude Code's config folder, and start a new session. Claude Code records the plugin as not "
  + "installed or disabled.";
// fixed words: the step, then that the install record could not be read
const RECORD_UNREAD = `Tell the user to install Matt Pocock's skills as his plugin, \`claude plugin install ${PLUGIN}\`, `
  + "unless it is: Roadkeeper could not read Claude Code's install record, `plugins/installed_plugins.json` in its "
  + `config folder (missing, behind a link, over ${FILE_CAP_KB} KB or not its shape).`;
// fixed words: the step, then that settings.json could not be read
const SETTINGS_UNREAD = `Tell the user to enable Matt Pocock's plugin, \`claude plugin enable ${PLUGIN}\`, unless it is: `
  + "Roadkeeper could not read `settings.json` in Claude Code's config folder (missing, behind a link, over "
  + `${FILE_CAP_KB} KB or not JSON).`;
// fixed words: the step, then that the plugin's manifest could not be read
const MANIFEST_UNREAD = `Tell the user to reinstall Matt Pocock's plugin, \`claude plugin uninstall ${PLUGIN}\` then `
  + `\`claude plugin install ${PLUGIN}\`: Roadkeeper could not read its manifest, \`.claude-plugin/plugin.json\` in the `
  + "folder Claude Code's install record names (missing, outside the config folder, behind a link, over "
  + `${FILE_CAP_KB} KB or not its shape), so copies of its skills were not counted.`;
// fixed words: the step, then that skills/ was not read through a link
const SKILLS_UNREAD = "Tell the user to make `skills/` in Claude Code's config folder a plain folder, not a link or a file: "
  + "Roadkeeper does not read through a link, so copies of Matt Pocock's skills there were not counted.";
// skills/ entries looked at and manifest skills taken: far past a real folder's and the plugin's 27, a bound on the walk
const NAMES_CAP = 10000;
// characters of a manifest name kept before its trailing slashes are trimmed: the plugin's longest is 50, and the trim
// backtracks over a run of slashes, so a name's cost stays small
const NAME_CAP = 256;

// whether anything lies at the commands file's path: a link or a malformed file is the tools' to refuse, and the merge
// guard holds it as set up too
function hasCommands(records) {
  try { lstatSync(join(records, COMMANDS)); return true; } catch (e) { return e.code !== "ENOENT"; }
}

const isJsonObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

// fixed words and the count: the user's step while copies of the plugin's skills sit in skills/
function composeCopiesLine(count) {
  return "Tell the user to remove the copies of Matt Pocock's skills from `skills/` in Claude Code's config folder and "
    + `start a new session: his plugin ships these skills too, so each loads twice. Copies found: ${count}.`;
}

// The JSON object in the config folder's file at `parts`, a plain file under FILE_CAP with no link on the way from the
// config folder; null when it cannot be read so.
function readConfigJsonOrNull(config, ...parts) {
  const path = join(config, ...parts);
  if (pathFrom(config, path) === null || !noLinkOnTheWay(config, path)) return null;
  const text = readPlainFile(path, FILE_CAP);
  if (text === null) return null;
  try { const value = JSON.parse(text); return isJsonObject(value) ? value : null; } catch { return null; }
}

// The install record's plugins, an object keyed by `<name>@<marketplace>`, or null when the record cannot be read.
function readInstalledPluginsOrNull(config) {
  const record = readConfigJsonOrNull(config, "plugins", "installed_plugins.json");
  return record && isJsonObject(record.plugins) ? record.plugins : null;
}

// The plugin's key among the installed plugins, or null when none is its.
function findPluginKeyOrNull(plugins) {
  return Object.keys(plugins).find((k) => k.startsWith(`${PLUGIN_NAME}@`)) ?? null;
}

// The first install folder the plugin's entries name, or null when none names one.
function findInstallPathOrNull(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const entry = list.find((e) => isJsonObject(e) && typeof e.installPath === "string" && e.installPath.length < 4096);
  return entry ? entry.installPath : null;
}

// The skill names the plugin's manifest lists, a Set, or null when the manifest cannot be read inside the config folder.
function readManifestSkillsOrNull(config, installPath) {
  if (!installPath) return null;
  const inside = pathFrom(config, installPath);
  if (inside === null) return null;
  const manifest = readConfigJsonOrNull(config, inside, ".claude-plugin", "plugin.json");
  if (!manifest || !Array.isArray(manifest.skills)) return null;
  const listed = manifest.skills.slice(0, NAMES_CAP).filter((s) => typeof s === "string");
  return new Set(listed.map((s) => basename(s.slice(0, NAME_CAP).replace(/[\\/]+$/, ""))));
}

// How many entries in the config folder's skills/ are named for one of `skills`: 0 when there is no skills/, null when
// it is a link or no folder.
function countCopiesOrNull(config, skills) {
  const folder = join(config, "skills");
  try {
    const stats = lstatSync(folder);
    if (stats.isSymbolicLink() || !stats.isDirectory()) return null;
  } catch (e) { return e.code === "ENOENT" ? 0 : null; }
  const dir = opendirSync(folder);
  let count = 0;
  let looked = 0;
  try {
    let entry = dir.readSync();
    while (entry && looked < NAMES_CAP) {
      const isCopy = skills.has(entry.name) && (entry.isDirectory() || entry.isSymbolicLink());
      if (isCopy) count++;
      looked++;
      entry = dir.readSync();
    }
  } finally { dir.closeSync(); }
  return count;
}

// The lines saying the user's copies of the plugin's skills, or that they could not be counted.
function findCopiesLines(config, installPath) {
  const skills = readManifestSkillsOrNull(config, installPath);
  if (!skills) return [MANIFEST_UNREAD];
  const count = countCopiesOrNull(config, skills);
  if (count === null) return [SKILLS_UNREAD];
  return count ? [composeCopiesLine(count)] : [];
}

// The lines telling the user to switch to the plugin, from Claude Code's config folder: none once switched.
function findPluginLines(env) {
  const config = findClaudeConfigFolder(env);
  const plugins = readInstalledPluginsOrNull(config);
  if (!plugins) return [RECORD_UNREAD];
  const key = findPluginKeyOrNull(plugins);
  if (!key) return [SWITCH_LINE];
  const lines = [];
  const settings = readConfigJsonOrNull(config, "settings.json");
  if (!settings) lines.push(SETTINGS_UNREAD);
  else if (isJsonObject(settings.enabledPlugins) && settings.enabledPlugins[key] === false) lines.push(SWITCH_LINE);
  lines.push(...findCopiesLines(config, findInstallPathOrNull(plugins[key])));
  return lines;
}

function main() {
  const records = projectRecordsOrNull(readInput().cwd || process.cwd());
  if (!records) return;
  const lines = [LINE];
  if (!hasCommands(records)) lines.push(SETUP_LINE);
  lines.push(...findPluginLines(process.env));
  const context = lines.join("\n");
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }) + "\n");
}

try { main(); } catch { /* a pointer never stops a session */ }
