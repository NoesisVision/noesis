---
name: refactor
description: Plan and carry out a refactor in Noesis — pulling out what is written more than once, splitting modules too big to read, moving code to where it belongs — without changing behaviour, as a temporary plan in docs/plans approved first, then one green commit per step, the last of which deletes the plan. Use when the user asks to refactor, deduplicate, extract, share, split, move or restructure code (frontend or backend), clean up a module, or reduce duplication, even when they only say "this file is too big" or "this is copied everywhere".
---

# Refactor

A refactor changes how code is arranged, not what it does. A reviewer should be
able to trust each commit without re-testing the app, and when a reader _will_
see a difference, they decided it.

Follow the `karpathy-guidelines` skill throughout. The frontend's conventions
(`frontend` skill) and the boundaries in `AGENT.md` still hold. A refactor
does not get an exemption from them.

## 1. Survey, with numbers

Read the code before proposing anything, and count:

- **Copies:** each piece written more than once, with every place it lives
  (`file:line`), and whether the copies are identical or have drifted.
  SonarCloud misses copies that each fall just under its threshold, so look
  anyway.
- **Size:** line counts (`wc -l`) and importer counts for the large modules.
- **Disagreements:** where two copies do different things. Each one is
  either a bug or a choice the user must make (section 3).
- **Dead code and bugs** found on the way. Note them; do not fix them yet.

## 2. Write the plan, get it approved

Put it in `docs/plans/<name>.md` with a `Status:` line (`proposed`, then
`built in part` or `built`). Agree it before writing code. The plan is a
temporary artifact: the final commit of the refactor deletes it (section 7).
Its sections:

1. **Goals and scope:** what is extracted, what is split, which folders.
   Say that behaviour stays, apart from section 3's decisions.
2. **Rules for every step** (below), stated in the plan so each commit can be
   checked against them.
3. **Shared foundations:** each piece, its new home, and the copies it
   replaces.
4. **Splits:** for each module, its new files **listed bottom of the import
   chain first**, which is the order they are built in, and what covers them
   with tests.
5. **Decisions** (section 3 below).
6. **Steps:** the order they are built in (section 4).

### The rules

1. **Behaviour stays.** Each step is a move or an extraction. `bun run ci`
   stays green after every commit. No test changes what it expects, only
   its import paths.
2. **The old file keeps exporting what it exported.** A split module
   re-exports from its new parts, so importers move over gradually, or not
   at all. A re-export nothing uses any more is deleted; `knip` finds it.
3. **Dependencies point one way.** `import/no-cycle` is an error. A
   constant computed at load time from another constant (a set derived from
   a record) stays in the same file as its source, so load order cannot
   break it.
4. **Boundaries stay.** `shared/` imports only `shared/`. A feature is
   reached through its `*.api.ts` / `*.model.ts`. The frontend imports
   backend types only, so a backend enum is still copied, but into one place,
   with `satisfies Record<TheType, …>` and an exhaustiveness check, so a new
   value fails CI instead of being missed.
5. **No drive-by fixes.** A bug or dead code found while moving gets a
   commit of its own (`fix(...)`), separate from the move.

## 3. Decisions: where the copies disagree

When copies have drifted, merging them changes what someone sees or does.
That choice is the user's. List each one in the plan as a question with
the options, for example:

- the casing of a word
- which canvas's Escape is right
- whether every canvas gets a behaviour only one has

Ask the user before building it, and write the answer next to the question
(`→ title case`, `→ do nothing, inline has different needs`).

Until a decision is made, the shared code takes the difference as a
parameter, and each caller keeps its current behaviour. Each decision
becomes its own commit, typed `feat` or `fix` when the change is visible,
and listed in the PR under what a reader will notice.

## 4. Order of the steps

Build what tests cover best first, and what nothing tests last:

1. **Pure foundations:** ids, words, vocabulary lists, small utilities.
   Bug fixes found in the survey go in commits of their own.
2. **A shared kit** for what several components do alike (for example
   `shared/ui/diagram-canvas/`), with no change in behaviour.
3. **Pure module splits,** updating the tests' import paths only.
4. **Component splits** and shared components.
5. **Hooks and untested views,** each checked in the running app in light
   and dark (`run` skill), because no test renders them.
6. **The decisions,** one commit each.

Commit one step at a time with the `commit-message` skill, usually as
`improvement(<scope>): …`, and keep `bun run ci` green at each commit.

## 5. How to split a module

- **Keep the original file as the entry point.** It keeps the main export
  and re-exports the rest. A pure module may end up as a barrel.
- **Keep together what shares state.** If several functions share a map, a
  counter, or a set of refs, they stay in one module or one hook. Pass the
  shared state down only if the split still reads well. Comments that
  explain behaviour (strict mode, ordering) move with the code.
- **Pull out the pure parts** of a component (a function that builds nodes,
  a path, a reading) so they can be tested. Give them their first tests in
  the same commit.
- **Move a type out of a component file** when non-component code imports
  it.
- **Keep what a library needs stable** at module level (React Flow's
  `nodeTypes` / `edgeTypes`).
- **Promote a constant to an export** only when two of the new files use it.

## 6. Don't force a share

Sharing two pieces of code is worth it only if the result reads better than
the copies did. If the shared version needs more types than it saves, or
hides the ways the copies differ (for example, each loop treats a removal
differently), leave the copies as they are. Say why in the PR description,
so the next survey doesn't propose the same share again.

## 7. Close it out

- **Point the skills at the new homes.** If a skill names a file that
  moved, update that skill (`frontend`, `design-system`, …). Tokens added to
  `theme.ts` need `/design-sync` after the merge; say so.
- **Record what was built and what is left** in the PR description, not
  in the repository. It holds:
  - what was built, by plan section
  - the exceptions that were kept as they are, and why
  - a before/after table of line counts for each split
  - what is left, each item as a change of its own, with the reason it
    waits (often "nothing tests it, so it needs a check by eye")
- **Delete the plan** in the final commit. Nothing may link to it.
- **Open the PR** with the `pull-request` skill. Put the shared pieces, the
  splits table and the visible decisions in the description, with
  screenshots of the visible ones. Also list what was left out on purpose.
- After each step, look again at the largest module's line count,
  SonarCloud's duplication for the PR, and `knip`.
