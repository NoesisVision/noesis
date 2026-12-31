# How agents work with the design skills

Review of `prepare-design-doc` and `prepare-requirements`, 30 December 2026.
It covers how agents carried the skills out, what went wrong and why, what was
changed, and what is left to do.

## Summary

- Agents seldom failed at the format or the tools. They failed by **inventing
  details while writing the file** and by saving them without telling the user.
- Reminders in the skill text did not stop this, because the text is read long
  before the file is written. Two things did: a mandatory stop before saving,
  and a script that prints the right question at the moment it matters.
- From v8 on, no design was saved without a readings round, and code was read
  only after the user had agreed to it.
- Some faults still occur in one run and not in the next. Each case was run
  once or a few times, so the results show a direction, not a rate.

## What was analysed

No recorded sessions of real users with these skills exist. All data comes from
simulated sessions: one agent runs the skill against a copy of a sample
repository, another plays a user who answers only what is asked, from a sheet of
facts the first agent never sees.

| Data                      | Amount                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| Runs                      | 35 over eleven iterations, one of them with the old `create-design-doc`                            |
| Cases                     | 14: orders, returns, discounts, loyalty points, leave requests, equipment rental, vet clinic, etc. |
| For each run              | transcript, tool calls and answers, files left behind, cost, saved result                          |
| Audits by separate agents | 13, each comparing a run with the skill text and the sheet of facts                                |
| Cost of the runs          | about $97                                                                                          |

Control cases C1 to C5 were added during this review, so that changes were not
fitted to the cases that led to them.

Three effects belong to the test setup and are not counted as findings:
questions come as plain text instead of `AskUserQuestion`, some shell commands
are refused, and every user turn starts a new server session with an empty
working folder.

## Findings, causes and fixes

### Information from outside the allowed sources, or invented

| Finding                                                                                                                      | Root cause                                                                                                      | Fix                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Rounding, refusals, limits and defaults nobody gave were saved as rules.                                                     | They arise while the agent writes the file. The next call saved it.                                             | Step 6 "Show your readings, and stop". `check-design.ts` lists every added rule with the questions of its kind.        |
| The agent read code, and more of it than it had named.                                                                       | The skill did not name the allowed sources, and later did not say what a yes covers.                            | `interview.md` names three sources. A yes covers only the files named, and the agent says what it read.                |
| The agent's own recommendation was saved as the user's reason for a decision.                                                | The text of an option and the user's reason look the same once the option is picked.                            | `modelling.md`: a recommendation is not the user's rationale. Without a reason from the user it is not a decision.     |
| "The model shows that a placed order sends a payment request", although no relation says so.                                 | The conclusion came from the name of a block.                                                                   | Cross-check: what the system does today stands in a relation or a text of the model.                                   |
| Half a grosz "is rounded up" was reported as the user's answer (C3 in v8 and v10). The user had said only "to a full grosz". | The last answers led to a new detail, and the file was patched and saved in one step, after the readings round. | The last line of `check-design.ts` asks for such details before saving. Step 6 says to show new readings the same way. |

### Skipped steps and hidden problems

| Finding                                                                                                       | Root cause                                                                        | Fix                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| The reasons (who has the problem, its cost, rejected alternatives, scope) were not asked for.                 | A request that names a solution sounds complete.                                  | Level 1 of the interview asks for them in the first round, also when the request sounds clear.                      |
| Facts the user knew never came up, such as a minimum value per delivery or a notice the day before.           | The questions offer options, and options show only what the agent thought of.     | The rules level closes with an open question: what else must never happen, must always happen, or goes wrong today? |
| A partly answered question passed as answered: "net or gross" vanished behind "rounded how".                  | The script printed all questions of a kind in one line.                           | Each question stands on its own line and applies to every rule of that kind.                                        |
| "I don't know" became a settled rule (how three working days are counted).                                    | Nothing compared the user's gaps with the open questions in the file.             | `check-design.ts` prints the open questions and asks whether each "I don't know", whole or half, is among them.     |
| Requirements were saved without the last round, and seven questions first appeared in the report.             | The step allowed any gap to be written down as an open question instead of asked. | The last round is a stop. It is skipped only when there is nothing to ask or the user wants to stop.                |
| Existing and pending rules that the change affects were missed (VIP guarantee, two hours of free cancelling). | The cross-check named them only in general.                                       | The outline shows each affected rule and how it is affected. The cross-check goes through them one by one.          |
| Technical assumptions were first seen in the report.                                                          | The agent listed what it remembered, not what the overview held.                  | Step 6 covers every assumption of the overview, technical ones in a line each.                                      |
| Reports claimed "ready to build" or "checks passed" without grounds.                                          | The report step did not limit claims.                                             | Open questions come first in the report, and it claims only what the saved file or a tool's answer shows.           |
| Scope was lost in the design buffer.                                                                          | The format had no place for it.                                                   | It stands in the definition of the problem.                                                                         |

### Difficulties

| Finding                                                                                             | Root cause                                                   | Fix                                                            |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------- |
| 7 to 42 self-written scripts per run to read the model.                                             | No tool said what an element of a working file holds.        | `elements.ts` prints elements with their fields and relations. |
| Wrong input numbers, relations to unknown elements, missing scenarios, found only at save or never. | The service checks some of this at save and some not at all. | `check-design.ts` finds them before the save.                  |
| Scenarios saved with an empty `description`, in 6 of the 14 results of v6 to v9.                    | Neither the format text nor a check said what belongs there. | `format.md` says it, and the script reports empty texts.       |
| The dependency tool answered with more than 150,000 characters.                                     | It listed every dependency the design keeps.                 | It answers only with added and removed ones.                   |
| Business users were asked about Java and .NET scanners.                                             | The session hook also spoke up in a repository without code. | The notice says not to raise it when there is nothing to scan. |
| Drafts and the scripts that build them were lost between turns.                                     | They were in the session folder, which changes.              | `format.md` says to keep such scripts outside `.noesis/`.      |

## What the last iterations show

| Iteration | Cases      | Result                                                                                                                                                                                                                            |
| --------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v8        | C3, C4, T1 | Readings shown before the save in both designs. C4 missed the 300 PLN minimum and the notice to clients, C3 missed net or gross, T1 saved without the last round.                                                                 |
| v9        | C3, C4, C5 | All of these came up, and C5 stopped for its last round. New: C4 stored a refusal without asking about exceptions, C3 saved 42 scenarios without a description.                                                                   |
| v10       | C3, C4, C5 | C4 asked about exceptions, found that of the warehouse manager, and stopped a second time for the details this brought. No empty descriptions. All code read had been allowed by name. C3 again settled half a grosz alone.       |
| v11       | C3 twice   | The first run showed "half a grosz rounds up" before the save, with an example. The second named "contract prices are not rounded" in the list of readings but did not ask about it, so the user, who knew the rule, let it pass. |

v8 and v9 were audited by separate agents. v10 and v11 were read by the author
of the changes, which is weaker evidence.

A design run costs about $2.50 to $3.70 and takes 7 to 10 minutes of agent
time, a requirements run about $1.00 to $1.60. Two alternatives cost about $11.
The skill texts have about 5,200 words in total, and no run reads all of them.

## What is not solved

1. **Large scripts to write the file.** Every design run writes a program of 100
   to 570 lines to produce the JSON, mainly because each relation is an object
   of its own. This is the largest remaining cost and source of mistakes.
2. **Facts nobody asks about.** Uneven amounts and goods out of stock in C4 never
   came up in any run, although the skill names both as examples to try.
3. **A reading can still pass unnoticed** when it stands in a long list instead of
   among the questions, as the rounding did in the last run.
4. **Not tested:** alternatives since v7; the skills in the agent of the Noesis
   page; the real `AskUserQuestion` dialog; users who are not simulated.

## Implementation plan

Done, in the working tree and not committed:

- Skill texts: `prepare-design-doc`, `prepare-requirements`, `shared/`.
- Scripts: `elements.ts`, `check-design.ts`, `model-file.ts`, with tests.
- Service: the dependency tool, the option `--find` in the policy of the page's
  agent, and a clearer answer for an unknown id.
- Hook: the scanner notice.

Next, in this order:

1. **Try the skills with a real user**, in Claude Code and in the Noesis page.
   Keep the transcripts and compare them with the tables above. Done when three
   real sessions, one of them in the page, have been reviewed.
2. **Add a compact input for relations.** Let the agent write a behavior with its
   inputs, output, calls and rules in one place, and let a script expand it to
   the format of the service. Compare lines written, cost and mistakes on C3 and
   C4. Done when no run needs a program of its own to write the file.
3. **Run the alternatives case again** (A1) after step 2, when it is cheaper. Look
   at whether the comparison lists the assumptions of both designs and whether a
   reason is recorded only when the user gave one.
4. **Move checks into the service** where a saved file can show the mistake: empty
   descriptions, wrong input numbers, rules without a scenario. The script then
   keeps only the questions for the agent.
5. **Keep the cases as a repeatable test.** The runner and the cases are in a
   temporary folder today. Decide whether they belong in the repository, then run
   C3, C4 and C5 after each larger change of the skills.
