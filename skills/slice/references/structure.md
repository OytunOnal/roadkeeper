# Structure

How a project's modules are laid out, checked and planned. Uses the vocabulary of `mattpocock-skills:codebase-design` (interface, depth, seam, adapter), Module, Deep module, Entry and Mixed levels from `${CLAUDE_PLUGIN_ROOT}/GLOSSARY.md`, plus one word:

- **Level**: a ring of the dependency rule, placed by what its files know (`## Levels`).

## The shape

- A folder is a deep module: its one entry, the one source file at its root, is its interface; everything else sits in folders under it, private. Deep modules nest.
- Code sits flat until a deep module forms and takes its folder.
- An entry's level tag: `// @level domain`. A file outside every deep module carries its own.
- A tag is its file's first comment; an Astro file's tag opens its frontmatter; a Python file's is `# @level domain`, after any shebang and encoding line.
- Seen from outside, a deep module has its entry's level: the outermost level the entry wires.
- A private file names its own level.
- A file takes the level whose `## Levels` definition fits what its code does; an edge that then points outward is written as an exception or debt, never fixed by re-tagging. A rule's or a use case's own fault line stays with it; presentation holds the files whose job is wording. One whose code holds two levels names both, `// @level application infrastructure`: mixed levels, debt under an exception until it is split.

## docs/roadkeeper/dependency-rules.md

Copy this into the project, and keep its comments.

```markdown
# Dependency rules

## Modules
<!-- a deep module's folder per line, or none; `folder/*` declares every folder directly under it -->
- `src/order`
- `src/order/line`
- `src/db`
- `src/gateways/*`

## Levels
<!-- innermost first; changing them takes an ADR; kernel, domain and application: no disk, clock, network or process -->
1. kernel — generic computation that knows nothing of the project (text, paths, dates); anyone depends on it, as on the language's own library
2. domain — the project's concepts and rules
3. application — the use cases, and the ports outer levels implement
4. infrastructure | presentation — infrastructure, the adapters at the ports (a database gateway, an HTTP client, the disk, a process) and another program's formats (its command lines, its output, its files); presentation, the UI, CLI or HTTP handlers and the words and pages a person reads; same ring
5. main — wiring that builds the adapters and hands them to the application, and a deep module's entry that wires its levels; dropped when nothing wires

## Rules
<!-- for the reader; the check does not read this section -->
- Dependencies point inward: a file depends on its own level or an inner one. A file of mixed levels counts as its outermost.
- Two levels on the same ring never depend on each other.
- A file names one level; a deep module may hold several.
- A deep module's one entry is the one source file at its root; everything else sits in folders under it, which are not modules unless declared.
- Code reaches a deep module only through its entry, a test too; what is inside it, inner modules too, is private.
- Deep modules nested in one parent, and top deep modules, never depend on each other in a cycle.
- An exception never hides a cycle.

## Exceptions
<!-- a dependency allowed until a version or a date; a line naming one path, a file or a module's folder, covers only what is wrong with that path itself (a file's mixed levels or missing level, a module's root files or missing level), never its edges or a cycle -->
- `src/order/legacy.ts` → `src/db` — why it is allowed (v0.6)
- `src/order/export.ts` — its file writer is infrastructure (v0.6)
- `src/db` — two entries until the split (v0.6)

## Tests
<!-- test file patterns: * within a folder, ** across folders; - `tests/` mirrors `src/` says a tests folder holds a code folder's suites at the same paths, so a test there is inside the module at its path; under several, the longer tests folder first, then the first whose path lands in a module -->
- `**/*.test.ts`

## Ignore
<!-- generated files, such as build output -->
- `**/dist/**`

## Relations
<!-- association, aggregation or composition, where the code cannot show them -->
- composition: `src/order` → `src/order/line`
```

The structure command writes `docs/roadkeeper/structure.json` from the code. To set it up, read `structure-command.md`.

Its last step, the stamp, writes nothing on a line the check reads as the disk unread (a declared module with no folder, the digest bound, a root file off the walk); a stale or hard line never stops it.

## The check

Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-check.mjs` in the project root. It reports:

- a deep module, a private file, or a file outside every deep module, with no level;
- a deep module with more than one source file at its root;
- a file of mixed levels;
- a dependency that points outward;
- an import into a deep module past its entry, a test's too;
- a cycle between modules;
- a level named like a module's folder;
- a kernel, domain or application Python file importing anything but the project's own modules and the standard modules that do no I/O, or calling the clock or the built-in `open`, or such a C# file using a namespace outside the .NET ones that do no I/O, `Console` or `Environment`, or reading the clock, its `.csproj`'s `<Using>` items, and those of each `Directory.Build.props` at or above it, read as its own `using`s (`inner-levels-pure`; a module the project holds is its own, even when it shadows a standard one's name): the files of both languages breaking it when the structure command first wrote `impureBaseline` sit in its `impureBaseline`, shown as debt until fixed, and a fixed file leaves it; a `.csproj` compiling such a file with `ImplicitUsings` enabled, by it or a `Directory.Build.props` over it, is refused, never debt;
- debt still covered by exceptions;
- a `structure.json` older than the code.

It exits 1 when a rule is broken or `structure.json` is stale. It reads the tracker snapshot, in a worktree with none its main checkout's; with none anywhere, a `note` line says version exceptions were not judged. A `shallow?` line, advisory, names a deep module whose one code file is its entry: it hides nothing.

The Road's Architecture tab opens on the check's unread, stale and level-name lines, and draws the graph under them.

## Planning a slice

The spec gets a `## Structure` section:

```markdown
## Structure
- module `src/order/line` @domain — the order's lines
- edge `src/web` → `src/order` — dependency
- seam `src/order` — production: the Postgres gateway; test: an in-memory gateway
```

- **module**: a module the slice adds, or levels it adds to one. A new module also gets its `## Modules` line, unless a `folder/*` line covers it.
- **edge**: a dependency between two modules, with its kind. Both ends are the project's own modules; a package a module uses is named in its module line's text, since `structure.json` records no edge to a package.
- **seam**: a module whose interface is the seam, with its adapters.

Nothing else goes in the section.

1. Write the spec issue to two files in your scratch directory under `.run/`: its body, `gh issue view <N> --json body --jq .body > <scratch>/spec.md`, and the issue, `gh issue view <N> --json number,title,body > <scratch>/spec.json`.
2. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-plan.mjs draw <scratch>/spec.md` in the project's tree, or with `--root <tree>` from elsewhere. It draws the plan over the current structure: existing modules in grey, new ones in colour.
3. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-plan.mjs page <scratch>/spec.json` the same way. It writes the plan page, the plan drawn before beside after as the Architecture tab draws it, a still drawing, and prints its absolute path, or a line saying why it drew none and what to do. Open the path in the human's default browser for `SKILL.md` step 4 with the OS's open: `Start-Process <path>` in PowerShell on Windows, `open <path>` on macOS, `xdg-open <path>` on Linux. The browser extension refuses `file://`, so the OS opens it.
4. Put the drawing and the page in front of the human with the spec; the human approves on both.
5. After the build, write the base from the default branch (`gh repo view --json defaultBranchRef --jq .defaultBranchRef.name` names it): `git show <default>:docs/roadkeeper/structure.json > <scratch>/base.json`. Then run `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-plan.mjs check <scratch>/spec.md <scratch>/base.json` in the PR's tree, or with `--root <tree>` from elsewhere; `--no-base` goes in place of the base when the slice adds structure.json. It reports what was built but not planned, and planned but not built.

## Known debt

- When the check first runs on existing code, each violation becomes an exception with a version: an edge's line names its two ends; a line naming one file or module's folder covers that path's own rulings.
- When that version closes, the exception is a violation again.
- To move the version, give a one-line reason in the PR.

## At a milestone

The close's tidy-up run checks the structure as of the milestone's version (`skills/tidy-up/SKILL.md`, step 2):

1. Its architecture read runs `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-check.mjs --stamping <the milestone's version>`. A stale or unread line stops the run and blocks the close until fixed.
2. Each `coming` line (an exception about to expire) is an item of the close's tidy-up run (`SKILL.md`, When the milestone's last slice lands), fixed by `architecture-reader`'s proposed fix; one its rule skips is asked of the human right after the run.

## Adopting

1. The tour proposes the modules it found and their levels; the human corrects them.
2. The first slice after adoption adds the `@level` tags and sets up the structure command.
3. Every violation the check then reports becomes an exception with a version.
