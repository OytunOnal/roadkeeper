# Briefing subagents

What a slice's subagents are told: implementers, the merger, the code-review axes, the security review, `product-critique-agent`, `architecture-reader`, and `analyst` at the slice's retro.

- A brief points to the spec, tickets, commits and this file. It copies only what this file says to paste.

## Every brief

- **First:** every brief opens with this block, pasted whole:

  > **Shell**
  > - The shell starts where you work. No `cd`.
  > - One command per call. `&&`, `;`, `|` and `$( )` are chains.
  > - A silent result is exit 0; a failure shows its code, so nothing is chained to read it.
  > - A background run's end comes as a notice: end your turn to wait for it, then read its output file whole, once.
  > - Literal arguments. No `$variable`, `$env:` assignment, glob or loop: use Glob, Grep or a script file.
  > - A file you write yourself is written with Write or Edit, or as a script file. No heredoc, `node -e`, `python -c` or `sed -i`.
  > - A file at a revision: `git show <rev>:./<path> > <file>`, in Bash; `--output=` leaves that file empty, and without `./` Git Bash rewrites a `<rev>` holding `/` as a path.

- **Issues:** the brief pastes the tracker's read command (the tracker doc's **Read an issue**). One call per issue.
- **Writing:** what the agent writes is plain and short, each thing once.
- **Scratch:** one folder the brief names, `.run/<role>-<ticket>/`, inside the agent's own worktree, never another checkout's. Make it first, write only there, delete it after the report. An agent that commits nothing runs without worktree isolation: Claude Code removes an unchanged worktree, its scratch with it.
- **Isolated:** in an agent launched with worktree isolation, Claude Code refuses (seen 2026-10-26) a Write outside its worktree and any `cmd` call; it runs Bash `rm <link>` without `-r` and a script file run by its path.
- **Report:** the agent's final message, as text; the session saves it whole. No report file.
- **Keep changes:** discard nothing (no `git checkout --`, restore or stash).
- **Plugin path:** the brief writes out the plugin's folder for `${CLAUDE_PLUGIN_ROOT}`; a Bash call has none.

## Green

The plugin's green, `node ${CLAUDE_PLUGIN_ROOT}/scripts/green.mjs`: the structure check, then the project's commands file's steps, then the tested tree stamped; a stamped tree runs nothing; a tree differing from a stamped one only in files no step reads runs its doc tests alone.

- **The session's:** run in the worktree holding the PR's head, after the merges (**After the merges**) and before the PR's merge. A red one on test files is rerun once, `green.mjs --rerun-failed`, which refuses a failed file reaching the change; a red the rerun repeats or refuses goes to a fix agent (the session itself in a slice it built under `/mattpocock-skills:implement`), then the green runs again.
- **Builders, fix rounds and the session building a slice** run their cases by id (Builders, **Build**), never the green. Before each push they run `green.mjs --without-tests`: the structure check, then every green step but the tests, in seconds; a red there is fixed before the push.
- **After the merges:** once the last ticket's merge is pushed, on the integration branch's tip (the session's own branch in a slice it built under `/mattpocock-skills:implement`), the session runs `same-cases <base>`, the commit the integration branch started from, over `reader-tests`' list of every file the builders' reports name as moved, and the lists they give for each deleted one; then the whole green (**The session's**). A red the rerun repeats, or a changed outcome, goes to the next fix round.
- **Plainly:** a green or a suite runs in the foreground, with no redirect, wrapper or capture, its output read from the result. One expected to outlast the call's cap (600 s; a subagent's 180 s) starts in the background, awaited as the Shell block's notice line says. Nothing is edited until it ends. A subagent reports a run Claude Code stops for low memory and never starts it again. The session then holds: it launches nothing new, and once nothing else it launched runs, it runs the stopped run again itself, before what that run proves lands. A run stopped again with nothing else running goes to the human.
- **Report:** the output's last lines, and the exit code where the output does not end on it. A rerun's stamped line, naming its files, goes in the PR body's Evidence.

## Borrow-install, red-before, same-cases and reader-tests

The plugin's, run in the worktree; `--help` for the rest.

- **Borrow-install:** `node ${CLAUDE_PLUGIN_ROOT}/scripts/borrow-install.mjs` links the main checkout's install into a linked worktree with none, while both checkouts' `package-lock.json` beside it match. It says what it did in one line; exit 1 says where to install.
- **Red-before:** `node ${CLAUDE_PLUGIN_ROOT}/scripts/red-before.mjs <commit> <test file> ...` runs today's named test files on the commit's code and prints each case with its outcome. It lays today's copy of each test helper the named files reach through `structure.json`'s edges that the commit holds at its path and the map gives no level, and names those differing from the commit's in one line; a file with a level is code under test, never laid. A helper new or moved since the commit, one reached by an import line this change adds, or any helper in a project with no `structure.json`, is named beside its suite; a named file outside the test files' pattern is laid from today, not run.
- **Same-cases:** `node ${CLAUDE_PLUGIN_ROOT}/scripts/same-cases.mjs <commit> [test file ...]` runs them on the commit and on the working tree, and says same outcomes or each case whose outcome changed, with its failure text, crash line or skip reason on each tree under it.
- **Reader tests:** `node ${CLAUDE_PLUGIN_ROOT}/scripts/reader-tests.mjs [--run] [file ...]` lists the reader tests of the named files, else of the uncommitted change: where `structure.json` records the project's edges, the test files reaching a file through its importers up to the top, by import, by path, through a test helper or through a run list the commands file declares, each line naming the file it comes through; else the test files whose own text names a file's path or one of its exported names. `--run` runs them. It is not the green and writes no stamp.

## Builders

An implementer subagent, a fix round, or the session building a slice under `/mattpocock-skills:implement` or fixing it.

- **Launched at once:** each builder brief, fix rounds too, launches as soon as it is written, unless the session holds for a stopped run (Green, **Plainly**); the human gets a short summary of it as it starts. Merger briefs get none.
- **Start:** fetch, then reset your own branch onto origin's tip of the integration branch (the PR's branch in a fix round): the branch your worktree was given, or the branch of its own that the session building a slice under `/mattpocock-skills:implement`, or fixing it, works on. Check out no other branch. Then run borrow-install, before any suite or the structure command.
- **Push:** after `green.mjs --without-tests` passes (Green), `git push origin HEAD:<branch>` to the branch the brief names (the session building a slice under `/mattpocock-skills:implement`, or fixing it: its own branch); no force push. A brief that names none: push nothing.
- **Build:** with the `mattpocock-skills:tdd` skill. The suites your change touches are `reader-tests`' list: run their cases by id while you work. The whole suites run after the merges (Green, **After the merges**).
- **Red first:** quote each case's line from red-before on the base.
  - Green there: report it as a guard, and keep it.
  - Red only because its file or the entry it calls is missing, or because the base refuses its input for another reason: not red; report it apart, with the reason the base gave.
  - Unknown: not red; report it apart with the crash its file's line names.
- **Move:** a move, a refactor or a suite split is its own commit. A text move is proven by a diff whose lines only move; a code move by same-cases after the merges (Green, **After the merges**). A ticket that also changes behaviour, rewords what moved, or adds a rule commits that after the move. A split's cases keep their ids, each unique across its files.
- **Moved case:** what a case moved to another suite asserted that the new suite cannot see stays asserted where it was.
- **Commits:** a move carries the path fixes and debt rows that keep it green.
- **Finish:** merge the base's tip into the branch with `--no-commit`. In a structured project, when the merge changes `docs/roadkeeper/structure.json`, rerun the structure command `CODING_STANDARDS.md` names, a conflict there included, and add its output. Then commit the merge.
- **Report:** branch, commits, the runs' last lines, each file moved (its new path) or deleted (with `reader-tests`' list for it, run before the deletion's commit), each choice the brief or the grill's rulings left open (one line each), what it could not do.

### Merger

- Open origin's tip of the integration branch detached. Never check the name out. Then run borrow-install.
- Read the implementer's commits (Reviews, **Diff**) against Builders, **Commits**; a break is reported, not merged.
- Merge one implementer's branch as Builders' **Finish** says. Keep both sides' intent through a conflict.
- Push the merge to the integration branch by name. Run no suite and no green: the check after the merges proves the merged tree (Green, **After the merges**). Report the merge commit and the push.
- Close the ticket it merged (the tracker doc's **Close**) with "Merged into <branch> at <sha>".

## Reviews

- **Spec axis gets:**
  - the builders' reports, whole;
  - red-before's command.
- **Spec axis starts** like a builder (Builders, **Start**), and pushes nothing.
- **Spec axis runs:** what the slice ships, on this repository, and checks one number of its output by hand. Suites only through red-before, or one case at a time by its id.
- **Shaped:** each new rule the slice ships is run where it fires. The Spec axis sets up the shape in its own review worktree (a second root file, a one-file module, a linked folder), one at a time, each from a worktree with no changes; runs the rule; reads its output against the spec; puts the shape back before the next. A shape for a tool builders run (red-before, same-cases, the green, a hook) is laid in a scratch project, a repository made for the shape inside the review worktree, and runs from that project's main checkout and from a linked worktree of it under its `.claude/worktrees/`. A rule that reads committed files gets its shape committed there, the commit taken back after. A linked folder points only to a folder made for it inside the worktree; it is removed as the link alone, by Bash `rm <link>` without `-r`; links the tools laid are left alone. Every brief's **Keep changes** and **Scratch** yield to these shapes. The report names each shape and what the rule printed on it; the shapes come from the spec's rules.
- **Report lines:** each "not used" or "could not" in a builder's report is a finding to rule on.
- **Changed values:** follow each changed name, path, constant, format or retired step to every reader, found with the Grep tool. Name the one missed.
- **Moved text:** for a ticket that moves or merges prose, the Spec axis places every source line, section by section, old line → new line or none; a moved line is placed by the diff, a changed one by hand (**Diff**); each none is a finding.
- **Writer's lines:** a reader of another program's output is read against every form that program's source prints; the review lists them and names any left to the reader's fallback.
- **Client behaviour:** test it as a user reaches it: a real keypress, a real control. A handler called from script is reported as scripted.
- **Diff:** `--stat` first, then the diff written with `--color=always --color-moved=dimmed-zebra` into the scratch folder (`--output=`) and read in parts: a dim or bold line moved, a red or green one changed, found with the Grep tool and `^\x1b\[(31|32)m`. The same for one commit's `git show`, a merge commit's with `--diff-merges=first-parent`.
- **Names:** the Standards axis lists every name the diff adds, each read against `${CLAUDE_PLUGIN_ROOT}/ROADKEEPER_STANDARDS.md`'s Names.
- **Security:** the bar is `${CLAUDE_PLUGIN_ROOT}/ROADKEEPER_STANDARDS.md`'s and `CODING_STANDARDS.md`'s `## Security`, and the accepted rows of `docs/roadkeeper/threats.md`. The axis reads the branch's diff against the default branch as **Diff** says and applies `security-review`'s method to it: the skill itself reads the session's own checkout, so from a review worktree it sees no diff.
