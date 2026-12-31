---
name: implement-dotnet
description: Implement a Noesis design document in a C# / .NET project that uses the NoesisVision toolkits — scripts generate the types, signatures, wiring and spec skeletons, you fill in the bodies, then the build, a scan compared with the design, the tests and an independent review prove the result. Use when the user asks to implement, code or build a design document, or a change's design, in C# or .NET.
argument-hint: [change-id] [design-doc-id] [instructions]
---

# Implement a design document in .NET

The design document is the only source of truth about what to build. Existing
code tells you how this project writes things, never what the change should do.
What neither the document nor the guidelines decide is a **gap**: take the
smallest choice that keeps every designed rule, and report it.

Scripts are in `${CLAUDE_SKILL_DIR}/scripts`. Run them with `bun` in the folder
of the solution; their output says all you need, so do not read their code.
Below, `$DESIGN` is the design document, `$BEFORE` the model scanned before the
change and `$AFTER` the one scanned after it. The Noesis tools write such
working files to the folder of the session, which goes when the service stops,
so keep `$DESIGN` and `$BEFORE` as copies in your scratch directory. Choose two
more paths there, for files that do not exist yet: `$BRIEF`, the design in
reading form, and `$PLAN`, your answers to what the design leaves open. These
names stand for paths in this text; no shell variable has them.

## Steps

1. **Find the design.** `list_changes`, then `list_design_docs_in_change`. Use
   what the user named; ask when several fit. Get it with
   `get_design_doc_in_change` and a `workingFile`, and copy that file to
   `$DESIGN`. The working tree must be clean apart from `.noesis/`; if it is
   not, ask.
2. **Read.** Scan with `scan_system_model`, get the model with
   `get_newest_system_model` and a `workingFile`, and copy that file to
   `$BEFORE`: no tool gives an older model once you scan again. Run `brief.ts
   $DESIGN $BEFORE > $BRIEF` and read all of it, not the JSON. Read
   `references/coding-guidelines.md`. Stop and ask when the design contradicts
   itself or the scanned model, or when an open question changes what the
   business can see and the design does not say what to assume.
3. **Scaffold.** While `$PLAN` does not exist, `scaffold.ts $DESIGN $BEFORE
   $PLAN` only writes it: a plan of what a design document cannot say. Fill it
   in from the design first, then from the conventions of the neighbouring code;
   every entry the design does not settle is a gap. Run the script again: it
   writes the code, and lists what a compiler will not remind you of.

   When you find a wrong answer in the plan before you wrote any code yourself,
   generate again. The script needs a clean working tree, so first undo what it
   wrote: `git checkout -- . ':!.noesis' && git clean -fd -e .noesis` restores
   the files it changed and deletes those it created, and leaves the designs and
   scans in `.noesis` alone. Then correct the plan and run the script. Once you
   wrote code, never run this command, it deletes your work: correct the code by
   hand.

4. **Implement.** Fill every `NotImplementedException` and `TODO`, domain first,
   then use cases, adapters and specs. Read `references/specs.md` before the
   specs. Open only the files you change, the types they use, and the examples:
   for each kind of thing you write, `$BRIEF` names under "Examples in the
   project" the nearest one of that kind, to show how this project writes it.
   Where it says `none`, the guidelines are enough. `toolkits.ts` names the
   README of each toolkit in the version this solution uses; read the part you
   need, such as the SQL one before an adapter. Signatures it leaves out are in
   the `.xml` files listed with it. Keep the generated names, signatures,
   attributes and step texts: they are the design. Schema and indexes follow
   from what the design stores and reads.
5. **Check**, in this order. Fix the cause and repeat from the first check
   until all pass:
   1. `check.ts code`: no holes left, build, format, analysis.
   2. `scan_system_model`, then `get_newest_system_model` with a `workingFile`,
      which is `$AFTER`, then `compare.ts $DESIGN $BEFORE $AFTER`. It counts
      what it found and names the file that lists it: read that whole.
      Remove every difference; one that you cannot is a gap. Find in the code
      each thing it says no scan can show. Remove what is in the code but not
      in the design, unless a designed rule needs it.
   3. `check.ts tests $AFTER`: only the tests that reach the changed code:
      domain, application, then infrastructure.
6. **Review.** Start another agent with this prompt and nothing about your own
   reasoning: "Review the uncommitted changes of `<folder>` as
   `${CLAUDE_SKILL_DIR}/references/review.md` says. The design is in
   `$BRIEF`." Check every finding yourself against the code,
   the design or a failing test. Fix what is true, refuse the rest with the
   evidence, and repeat step 5 after a fix. A proof the design lacks may
   become one more scenario of its rule; report it.
7. **Run all tests** once the review is settled: `check.ts all-tests`. The
   selection in step 5 cannot see what a change does through SQL, registration
   or shared state. When a test fails, fix the cause, repeat step 5, and run all
   tests again.
8. **Report**, briefly:
   - what was built and the result of each check;
   - **gaps**: every choice the design did not make, each with what you chose
     and what depends on it; first those the business would notice;
   - what you are not sure of, did not do, or could not check;
   - the review findings you refused, and why;
   - how many scans you stored: each stays in the graph, and no tool deletes
     one.

   Leave the changes uncommitted, and the design document as it is.

## Rules

- Reach the knowledge graph through the Noesis tools only. Never open, list,
  change or delete the files under `.noesis/graph/`.
- When the design and the guidelines disagree, the design wins; report it.
- Existing tests change only where the design changes their rule or scenario.
  A failing test elsewhere is a finding, not something to adapt.
- Never suppress a warning, skip a test, or lower a check to pass.
- An adapter of an external system whose contract the design does not give
  stays `NotImplementedException`, and is a gap.
