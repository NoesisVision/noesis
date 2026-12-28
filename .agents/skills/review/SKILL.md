---
name: review
description: Review code in this repository — a diff, commit, branch, pull request, file or module — the way its owner does, and learn from every review. Use for EVERY review here; also when another skill or agent needs a review step. Use it instead of any generic review habit, even for a one-file diff.
---

# Review

Judge a change as the owner of this repository would, then get better at it.
The rules about what code must look like are not here. They live in
`.agents/rules/`, where agents that write code read them too. This file holds
only how to think while reviewing.

## 1. Load only what the change needs

1. `.agents/rules/architecture.md`: always.
2. One language file per language in the change, never the others:

   | Changed files       | Load                           |
   | ------------------- | ------------------------------ |
   | `*.ts`, `*.tsx`     | `.agents/rules/typescript.md`  |
   | `*.cs`, `*.csproj`  | `.agents/rules/csharp.md`      |
   | `*.java`, build files of a Java project | `.agents/rules/java.md` |

3. The skill that owns the area, when the change is in it: `frontend`,
   `design-system`, `value-objects`, `logtape`.

`AGENT.md` is already in context. A rule there counts like a rule here.

## 2. Think in this order

Stop going down the list when a level fails. Nobody needs a naming remark on
code that should not exist.

1. **Intent.** Say in one sentence what the change is for. Take it from the
   request, the commit message or the plan in `docs/plans/`. If you cannot,
   ask. Review against the intent, not against the diff.
   Code reviewed without a diff (a module, an example) has no intent of its
   own: ask which kind of finding is wanted before any reviewer starts. In an
   example that shows the toolkits, that is the toolkits' mechanisms and the
   coding style, not the example's business rules.
2. **Whole, not hunks.** Read every changed file in full, and every caller of
   each changed public name.
3. **Existence.** Does each part serve the intent? What is here that the
   intent did not ask for? What could be deleted and nothing would break?
4. **Place.** Does the code sit with the owner of the knowledge it uses? Would
   a reader look for it here?
5. **Model.** Do the names say what the domain says? Can a wrong state be
   written down with these types?
6. **Behavior.** Follow one real input from entry to result, then the one
   input most likely to break it. Run the code or its tests. Do not predict
   what they do.
7. **Proof.** For each new behavior, name the test that fails without it.
8. **What the diff does not show.** List what should have changed with it and
   did not: the same construct in the other parser, a golden file, a contract
   list, `AGENT.md`, a README, a skill that names a moved file.

Leave to the machines what they check: formatting, lint, types, unused code.
Run them if nobody has. Report their failures, not your own style remarks.

## 3. A finding needs evidence

A finding is a location, what is wrong, what it causes, and the fix. You have
checked it: you read the caller, ran the test, or reproduced the failure. A
suspicion you could not check is a **question**, and you say what you did not
check.

A finding that rests on a rule cites its id (`A3`, `CS1`). A finding that
rests on no rule is either a defect (wrong result, lost data, broken build)
or a matter of taste. A matter of taste goes to section 5, not into the
report as a fact.

## 4. Report

1. Verdict in the first line: **ship**, **fix first** or **rethink**.
2. Findings, most severe first, in three groups: **Must** (wrong or breaks a
   confirmed rule), **Should** (breaks a `seed` rule, or costs the next
   reader), **Question**.
3. One finding, one or two lines: `path:line`, the problem, the consequence,
   the fix.

No praise, no summary of the diff, no finding you would not fix yourself.
Do not change the code unless the user asked for fixes.

## 5. Ask when in doubt

Ask the user instead of guessing when:

- the finding is taste and no rule covers it;
- two rules disagree, or a rule looks wrong for this case;
- the code follows a pattern you cannot tell is intended;
- you do not know how far a new rule should reach (this file, this language,
  all code).

Ask after the report, not before it, in one batch of at most four questions.
Each question shows the code, the options and your recommendation first. Use
the host's question tool when there is one. Every answer becomes a rule
(section 6), so the same question is never asked twice.

## 6. Learn from every review

Do this in the same turn as the user's reaction, without being asked.

| The user                                   | You                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| rejects a finding                          | find the rule or thinking step that produced it; narrow it or delete it               |
| adds a finding you missed                  | find why: no rule (add one), or a step in section 2 you skipped or lack (edit it)      |
| answers a question                         | write the answer as a rule                                                            |
| accepts a finding from a `seed` rule       | remove the `seed` mark                                                                |
| fixes it another way than you proposed     | write the shape they chose as a rule                                                  |
| corrects the report's form or the questions | edit sections 3 to 5                                                                  |

Where it goes:

- What code must look like: `.agents/rules/`, in the narrowest file that
  holds every case. Its `README.md` says how a rule is written.
- How to review (what to read, in what order, what to report): this file.
- A rule of one area that has its own skill: that skill.

Before you add, look for a rule to sharpen. Prefer one better rule to two.
State the rule one level above the case, so it catches the next case and not
only this one. If you cannot tell which level, ask. A rule a linter can
enforce becomes a lint rule proposal, not prose.

End the turn with a line `Learned:` that lists each file and rule you changed,
or `Learned: nothing`. Do not commit these edits unless asked.
