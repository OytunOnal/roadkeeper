<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" alt="Roadkeeper">
  </picture>
  <p>A Claude Code plugin that runs a project from an idea to a maintained product, on top of <a href="https://github.com/mattpocock/skills">Matt Pocock's skills</a>.</p>
  <p>
    <img src="https://img.shields.io/badge/Claude%20Code-plugin-816400" alt="Claude Code plugin">
    <a href="https://github.com/OytunOnal/roadkeeper/releases"><img src="https://img.shields.io/github/v/release/OytunOnal/roadkeeper?color=816400" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-816400" alt="Licence: MIT"></a>
  </p>
  <p>
    <a href="#try-it">Try it</a> ·
    <a href="#what-it-does-now">What it does</a> ·
    <a href="#what-you-can-rely-on">What you can rely on</a> ·
    <a href="https://github.com/OytunOnal/roadkeeper/releases">Releases</a>
  </p>
</div>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/the-road-dark.png">
    <img src="assets/the-road.png" alt="The Road, the page Roadkeeper draws from a project's issue tracker, here for permitrulebook.com: its versions, what waits on its owner, and its code's architecture">
  </picture>
</p>

You decide at every checkpoint; each slice is specced, built test-first and reviewed in a pull request; and the work lives on your issue tracker, drawn as one page, The Road.

It is for a developer who builds and maintains software in Claude Code and wants the project to stay decided, verified and legible across sessions.

<details>
<summary>Contents</summary>

- [What it does now](#what-it-does-now)
- [Try it](#try-it)
- [Words](#words)
- [What you can rely on](#what-you-can-rely-on)
- [What Roadkeeper is not](#what-roadkeeper-is-not)
- [Where it is going](#where-it-is-going)
- [Proven on](#proven-on)
- [Feedback](#feedback)
- [Licence](#licence)

</details>

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#d9cba6", "primaryTextColor": "#22261f", "primaryBorderColor": "#a07c00", "lineColor": "#a07c00", "edgeLabelBackground": "#d9cba6"}}}%%
flowchart TD
  I["idea or existing code"] --> P["brainstorm, design,<br/>plan versions"]
  P --> S["slice by slice: spec,<br/>build test-first,<br/>review and<br/>structure check,<br/>merge"]
  S --> C["version close:<br/>critique,<br/>architecture read,<br/>release (the first is<br/>the launch), re-plan"]
  C -->|"next version"| S
  M["steward: each report<br/>after launch"] -->|"a bug joins<br/>this version"| S
  M -->|"an idea waits for<br/>the re-plan"| C
```

## What it does now

- **From an idea:** `/roadkeeper:genesis` sizes the project with you in four questions, brainstorms it into a one-pager weighed against market research, has you pick a design from its mockups, and plans the versions on your GitHub tracker.
- **From existing code:** `/roadkeeper:adopt` takes stock of what the code already does, walks you through it for your corrections, then plans the same way.
- **Version by version:** the work is planned as small versions, each named by what the product can do; new ideas wait as candidates, and at each version's close everything open is re-planned with you, its critique's and architecture read's findings included. A version's number says what changed for you: the first number rises when you must act.
- **Slice by slice:** each slice is built test-first and reviewed in a pull request against your coding standards, its spec or issue, and security; one larger than a ticket, or with a new screen, is first questioned with you until every decision is made and written as a spec. Each question's options show what checked the facts they rest on, or say they are unchecked, and you rule on each choice a build made that your rulings had not settled, before its review. Before it merges, you see what it changes that can be seen, served from its branch; once its checks pass, it merges on its own.
- **Tried for real:** a merged slice turns real-green only once it has been used for real and works.
- **A retro after each slice:** it reads the slice's sessions and proposes changes to your checks, rules and docs; it brings you those seen in two of the last three retros, or severe ones, and keeps the rest as notes. Its table of what each session and agent did, and how long the slice waited on you, comes from one command, counted the same way every time, in hours and minutes, and ends where the slice's own work ends.
- **At each version's close:** a critique walks the product as a first-time user, the architecture is read, the test suite is read for cases that catch nothing another case misses, laid out as cards you pick from, each showing the code only its cases reach, and from v1 on a release says what the product can do now; before the first launch, the name, the licence and the launch checklist are settled too.
- **After launch:** `/roadkeeper:steward` takes each report: a bug is traced to the promise the product broke, with fixes offered for you to pick; an idea becomes a candidate.
- **The Road:** one page drawn from the tracker and the code's structure, showing progress by version, what waits on you, and the code's levels and modules; every arrow of its drawing runs between the boxes, never through one or along another, Fit shows every level at once, and "+" and "−" keep the module you selected in view.
- **Architecture:** the code follows clean architecture's dependency rule, each file at the level of what it knows: generic code (the kernel) innermost, the project's rules (the domain) around it, then its use cases, and every dependency pointing inward; and it is grouped into deep modules: a folder behind one entry file, everything inside private, on one level or several, nested as it grows. The structure check holds both before every merge in JavaScript, TypeScript, Astro and Python code, and a test reaching past a module's entry fails it. The inner levels stay pure: your linter refuses a JavaScript or TypeScript file there that imports anything outside the project or reads the environment, the network or the clock, and the structure check refuses the same in a Python file, the built-in `open` included; breaches already in your code are recorded as debt when you update, so nothing goes red. The Road draws it all, and each version's close reads the code against it, so what an agent writes stays legible as it grows. [The rules](skills/slice/references/structure.md).
- **While it works:** hooks run your linter on every file written, keep each of the agent's shell calls to one plain command, and tell you at each session start what waits on you. A builder runs only the tests that really run or read the files its change touches, and a change to your documents alone runs only the tests that read them, so it goes green in seconds; a build finds the structure check or your linter red in seconds, before the green, and a test file that crashed partway is never read as passing. A refactor's proof that nothing changed takes about half the time when the old code already ran green, the green and that proof ask git less so they finish sooner, and the green names its slowest test files. An agent polling a run in a sleeping loop is told to wait for the run's notice instead. The structure check says the map is out of date when a test changes its imports. A green that went red only under load reruns just the failed test files; a fresh worktree borrows your main checkout's install; and every step stops only when its work truly hangs, however large the project. When something fails, the messages met most open with the step that fixes it, then say what went wrong: a refused write names how the linter failed, a test whose result changed after a refactor says why under its line, a fresh worktree is told where to install, and the session-start line counts from the tracker itself or says the read ran out of time.

What changed in each version: the [releases](https://github.com/OytunOnal/roadkeeper/releases).

## Try it

A plugin runs code in your session. Roadkeeper's are the hooks under `scripts/` ([What you can rely on](#what-you-can-rely-on)), and each acts only in a project holding `docs/roadkeeper/`: in your other projects they do nothing. What they read and write:

- `nudge`, at each session start, reads what it counts from the tracker through `gh` with your login, leaving the tracker's snapshot, `docs/roadkeeper/issues.json`, as it was; on the default branch only, it also redraws The Road, `docs/roadkeeper/road.html`, from that snapshot, for you to commit.
- `road-redraw`, after a command that writes to the tracker, reads it the same way and, on the default branch only, rewrites the snapshot and redraws The Road, for you to commit.
- `merge-guard` reads the pull request a `gh` merge names.
- The check at write runs your project's linter, as your `docs/roadkeeper/commands.json` names it.

Nothing else leaves your machine. Genesis or adopt sets up the project's tools, and with them your `.gitignore` names the snapshot ([Ignored files](skills/slice/references/project-tools.md#ignored-files)). Before you install it, read [`scripts/hooks.json`](scripts/hooks.json), which says when each hook runs; then the opening comment of each of the six files it names, which says what that hook reads, writes and refuses: [`nudge`](scripts/nudge.mjs), [`road-redraw`](scripts/road-redraw.mjs), [`shell-block`](scripts/shell-block.mjs), [`merge-guard`](scripts/merge-guard.mjs), [`check-at-write`](scripts/check-at-write.mjs), [`skills-pointer`](scripts/skills-pointer.mjs); then [`scripts/_hook.mjs`](scripts/_hook.mjs), the code they share.

1. In a terminal, install the skills Roadkeeper calls. This installs all of Matt Pocock's skills, for every project on your machine (`-g`), without asking (`-y`):

   ```
   npx skills@latest add mattpocock/skills -g -a claude-code -s '*' -y
   ```

2. Open Claude Code in your project's folder, and type:

   ```
   /plugin marketplace add OytunOnal/roadkeeper
   /plugin install roadkeeper@roadkeeper
   ```

3. In that session, type:
   - `/setup-matt-pocock-skills`, one of Matt Pocock's skills installed in step 1: once per project, the tracker and its labels;
   - `/roadkeeper:genesis` to start from an idea, or `/roadkeeper:adopt` to start from existing code;
   - `/roadkeeper:steward` after launch, with a report or without.

It works when `docs/roadkeeper/road.html` opens with your project's name on it. Needs Claude Code with plugins, `gh` logged in, and Node 20 or newer; the structure command needs Node 22 or newer.

## Words

- **Slice**: an issue on a milestone, named by what becomes possible once it lands.
- **Milestone**: a version, named by what the product can do; closed with a release from v1 on.
- **mock-green / real-green**: merged, not yet tried in real use; tried in real use and working.
- **waiting-on-you**: an issue only you can act on.
- **Genesis**: the mode from idea to launch.
- **Steward**: the mode after launch.
- **The Road**: the page drawn from the tracker, in three tabs: progress (done, now, next, ahead), waiting on you, architecture.

## What you can rely on

A change to one of these that makes you act, a file to move or a command to type differently, comes only in a major version, and its release says what to do.

- **Skills**, each `/roadkeeper:<name>`: `adopt`, `brainstorm`, `design-critique`, `devils-advocate`, `genesis`, `idea`, `launch`, `market-research`, `product-critique`, `retro-spec`, `road`, `slice`, `steward`.
- **Commands**, `node <roadkeeper>/scripts/<name>.mjs` in your project's root, `<roadkeeper>` being the folder Claude Code installed the plugin into, each with its usage in its header: `borrow-install`, `copy-lint-rules`, `green`, `reader-tests`, `red-before`, `road`, `same-cases`, `slice-runs` (the retro's table; besides the tracker, it reads Claude Code's transcripts of the project, under `~/.claude`, read-only), `structure`, `structure-check`, `structure-plan`, `structure-stamp`, `test-sweep` (the version close's page of test cards: it runs each carded test file whole, under Node's coverage and your project's own Python `coverage`), `version-forecast`.
- **General rules**, `ROADKEEPER_STANDARDS.md` at Roadkeeper's root: the rules every project's review holds. A project changes one only by a departure, a line under `## Departures` in its `CODING_STANDARDS.md` naming the rule and why.
- **Hooks**, each acting only in a project holding `docs/roadkeeper/`:
  - `nudge`, at session start, counts what waits on you from the tracker and, on the default branch only, redraws The Road from `issues.json`;
  - `road-redraw`, after a command that writes to the tracker, rewrites `issues.json` and redraws The Road in the background, on the default branch only;
  - `shell-block`, before Claude runs a shell command (its Bash, PowerShell or Monitor tool; your own terminal is never read), keeps each call to one plain command, since agents lose time and context on the rest: it refuses commands chained together (`&&`, `;`, `|`, `$( )`), a loop that sleeps while it waits on a run (its refusal tells the agent to wait for the run's notice instead), an interpreter given its program inline (`node -e`, `python -c`) or through a heredoc, `sed -i`, and `git show <rev>:<path> --output=`, which leaves the file empty and prints it whole, each refusal naming the form that works;
  - `merge-guard`, before a shell command, refuses `gh pr merge`, or a push to the default branch or a tag, until the tree that lands has run green;
  - `check-at-write`, after Write or Edit, refuses the written file's breaches of your project's linter;
  - `skills-pointer`, at every session start and after a compact or a clear, tells the session to work from Roadkeeper's skill files.
- **Files your project keeps**, under `docs/roadkeeper/`:
  - `structure.json`, the structure command's graph of your JavaScript, TypeScript, Astro and Python files (an Astro file's level tag opens its frontmatter; a Python file's is its first `#` comment, `# @level`), with the inner-level Python files that did I/O when it first looked kept as debt (`impureBaseline`), and `dependency-rules.md`, your levels and exceptions (`skills/slice/references/structure.md`); your lint copy, `roadkeeper-lint/`, whose first copy of `inner-levels-pure` names the one command that records your existing breaches;
  - `commands.json`, your project's own commands, which the green, red-before, same-cases, `reader-tests` and the hooks run (`skills/slice/references/project-tools.md`): a green step `{tests}` runs every test file; `docTests` lists the tests that read your documents, so a change to documents alone runs only them, and `notDocTests` the tests that name a document without reading it; `runLists` names the files listing commands a test runs, so `reader-tests` lists a test naming one for the scripts it runs. Its `js-ts` stack reads JUnit and ESLint's JSON, its `python` stack pytest's JUnit and the lint line `path:line:col: CODE message`; and `ceilings.json`, the files over 400 lines;
  - `one-pager.md`, `assumptions.md`, `ARCHITECTURE.md`, `threats.md`, `metrics.md`;
  - `design/`, `critiques/`, `research/`;
  - `issues.json`, the tracker's snapshot, and `road.html`, The Road, both written by the `road` command and the `road-redraw` hook; `road.html` by the `nudge` hook too.

## What Roadkeeper is not

- Not a code generator: the build is Pocock's `implement-spec` and `tdd`.
- Not autonomous: nothing merges before you have seen what can be seen and its checks pass, and it never publishes on its own.
- Not a hosted service: files in your repository, issues on your tracker.

## Where it is going

The next versions, by their titles:

- v3.5.0 — Roadkeeper's own tools keep up as they grow
- v3.6.0 — A retro runs once for every slice due, and Roadkeeper's tools start faster
- v3.7.0 — The test sweep reads every project, and Roadkeeper pays its small debts
- v3.8.0 — Roadkeeper's tools say what they did, and a slice runs without a hand
- v3.8.1 — Roadkeeper's skills and the Architecture tab read short and plain
- v3.9.0 — The checks see more
- v3.10.0 — Every project's checks fit its code
- v3.10.1 — Roadkeeper's own checks are kept once and prove a change in one run
- v3.10.2 — Roadkeeper's tools and tests split before they grow
- v3.10.3 — Roadkeeper's busiest files split along what they do
- v3.11.0 — The owner decides on a drawn page: the look before a merge, a slice's plan, the project's decisions and words

## Proven on

[permitrulebook.com](https://permitrulebook.com) and a private codebase run on Roadkeeper, and Roadkeeper is built with itself. Made by Oytun Önal.

## Feedback

Open an issue on [this repository](https://github.com/OytunOnal/roadkeeper/issues). Pull requests are not merged: each release replaces this repository's tree, so describe the change you want in an issue instead.

## Licence

[MIT](LICENSE). Skills copied from upstream keep their licence beside them: `brainstorm` and `launch` (Addy Osmani's agent-skills), `retro-spec` (Matt Pocock's skills), all MIT. Osmani's code-review lines sit in `ROADKEEPER_STANDARDS.md`, their licence in `skills/genesis/`.
