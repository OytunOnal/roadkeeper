<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" alt="Roadkeeper">
  </picture>
  <p>A Claude Code plugin for building and maintaining a software project, built on <a href="https://github.com/mattpocock/skills">Matt Pocock's skills</a>.</p>
  <p>
    <img src="https://img.shields.io/badge/Claude%20Code-plugin-816400" alt="Claude Code plugin">
    <a href="https://github.com/OytunOnal/roadkeeper/releases"><img src="https://img.shields.io/github/v/release/OytunOnal/roadkeeper?color=816400" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-816400" alt="Licence: MIT"></a>
  </p>
</div>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/the-road-dark.png">
    <img src="assets/the-road.png" alt="The Road, the page Roadkeeper draws from a project's issue tracker: its versions, what waits on its owner, and its code's architecture">
  </picture>
</p>

Roadkeeper keeps a project planned, tested and reviewed across Claude Code sessions. Work is split into versions and slices on your GitHub tracker; every slice is specced, built test-first and reviewed in a pull request; and you make the decisions at fixed points. It is for developers who build with Claude Code and want the project to stay coherent as it grows.

## What it does now

- **Starts a project.** `/roadkeeper:genesis` turns an idea into a one-page brief, checks it against the market, has you pick a design, and plans the first versions. `/roadkeeper:adopt` does the same for existing code, starting from what the code already does.
- **Plans in versions.** Each version is named by what the product can do and holds a few slices. New ideas wait until the next re-plan. The version number tells you what changed: the first number rises only when you have to do something.
- **Builds slice by slice.** A slice is questioned with you until every decision is made, written as a spec, built test-first and reviewed for spec and security in a pull request. If it changes the code's structure, you approve its plan as a before-and-after drawing. You see what it changes before it merges.
- **Checks real use.** A merged slice counts as done only once it has been used for real.
- **Learns from each slice.** A retro reads the slice's sessions and proposes changes to your checks and rules. It only brings you what keeps coming back.
- **Closes each version.** A critique walks the product as a first-time user. Then `/roadkeeper:tidy-up` runs unattended: it reads the architecture, the tests and the code against your standards, and lands each fix as its own merge, each on a passing build and each revertable. It asks you only about fixes that would change a written decision, and its report says what it landed, what it skipped and what the run cost.
- **Keeps the architecture honest.** Code follows clean architecture's dependency rule and is grouped into modules behind one entry file. A structure check enforces both on every merge for JavaScript, TypeScript, Astro and Python.
- **Shows everything on one page.** The Road, drawn from your tracker and code: progress by version, what waits on you, and the architecture.
- **Supports the product after launch.** `/roadkeeper:steward` traces each bug report to the promise it broke and offers fixes; ideas become candidates for the next version.

Changes in each version: [releases](https://github.com/OytunOnal/roadkeeper/releases).

## Try it

You need Claude Code, `gh` logged in, and Node 20 or newer (22 for the structure command).

1. Install Matt Pocock's skills as his plugin, and remove any copy of them from `~/.claude/skills/`:

   ```
   claude plugin install mattpocock-skills@claude-plugins-official
   claude plugin enable mattpocock-skills@claude-plugins-official
   ```

2. In Claude Code, in your project's folder:

   ```
   /plugin marketplace add OytunOnal/roadkeeper
   /plugin install roadkeeper@roadkeeper
   ```

3. Then run `/mattpocock-skills:setup-matt-pocock-skills` once per project, and `/roadkeeper:genesis` for a new idea or `/roadkeeper:adopt` for existing code.

It is set up when `docs/roadkeeper/road.html` opens with your project's name on it.

## What runs on your machine

Roadkeeper's hooks act only in projects that contain `docs/roadkeeper/`. They read your tracker through `gh` with your login, run your own linter and structure command, keep the agent's shell calls simple, and refuse a merge or a push to your default branch until the build has passed. `/roadkeeper:tidy-up` pushes and merges to your default branch, and only when you start it. Nothing is sent anywhere else.

Each hook's file opens with what it reads, writes and refuses. Start with [`scripts/hooks.json`](scripts/hooks.json).

## What you can rely on

A change to any of these that requires you to act comes only in a major version, and its release notes say what to do.

- **Skills**, `/roadkeeper:<name>`: `adopt`, `brainstorm`, `design-critique`, `devils-advocate`, `genesis`, `idea`, `launch`, `market-research`, `product-critique`, `retro-spec`, `road`, `slice`, `steward`, `tidy-up`.
- **Commands**, `node <roadkeeper>/scripts/<name>.mjs` from your project's root, each documented in its header: `borrow-install`, `copy-lint-rules`, `green`, `reader-tests`, `red-before`, `road`, `same-cases`, `slice-runs`, `structure`, `structure-check`, `structure-plan`, `structure-stamp`, `test-sweep`, `tidy-up-page`, `transcript-lines`, `version-forecast`.
- **Hooks**: `nudge`, `road-redraw`, `shell-block`, `merge-guard`, `structure-at-commit`, `check-at-write`, `skills-pointer`.
- **General rules**: `ROADKEEPER_STANDARDS.md`. A project departs from one only with a line under `## Departures` in its `CODING_STANDARDS.md`.
- **Files your project keeps** in `docs/roadkeeper/`: `commands.json`, `dependency-rules.md`, `structure.json`, `one-pager.md`, `assumptions.md`, `ARCHITECTURE.md`, `threats.md`, `metrics.md`, `road.html`, and the tracker snapshot `issues.json`.

Before a version's close, start the session in auto mode with your repository trusted, and give your project a `green` in `commands.json`, so tidy-up can run. To see your plan's weekly usage in its report, have your status line script save its input: `printf '%s' "$input" > ~/.claude/statusline-input.json`.

## What it is not

- Not a code generator: the building is done by Pocock's `implement-spec` and `tdd`.
- Not autonomous: a slice merges only after you have seen it, and nothing is published without you.
- Not a hosted service: everything lives in your repository and your tracker.

## Where it is going

- v4.1.0 — A retro runs once for every slice due and reads its whole work, and a green runs less
- v4.2.0 — The test sweep reads every project, and Roadkeeper pays its small debts
- v4.2.1 — Roadkeeper's tools say what they did, and a slice runs without a hand
- v4.2.2 — Roadkeeper's skills and the Architecture tab read short and plain
- v4.3.0 — The checks see more
- v4.4.0 — Every project's checks fit its code
- v4.4.1 — Roadkeeper's own checks are kept once and prove a change in one run
- v4.4.2 — Roadkeeper's tools and tests split before they grow, and the drawing's arrows keep their gap
- v4.4.3 — Roadkeeper's busiest files split along what they do
- v4.5.0 — The owner reads and decides on drawn pages: the look before a merge, a slice's plan, the project's decisions and words, related parts side by side

## Used on

[permitrulebook.com](https://permitrulebook.com), a private codebase, and Roadkeeper itself. Made by Oytun Önal.

## Feedback

Open an [issue](https://github.com/OytunOnal/roadkeeper/issues). Pull requests are not merged, because each release replaces this repository's contents; describe the change in an issue instead.

## Licence

[MIT](LICENSE). Skills adapted from other projects keep their licence beside them: `brainstorm` and `launch` (Addy Osmani's agent-skills) and `retro-spec` (Matt Pocock's skills), all MIT. Osmani's code-review lines in `ROADKEEPER_STANDARDS.md` carry their licence in `skills/genesis/`.
