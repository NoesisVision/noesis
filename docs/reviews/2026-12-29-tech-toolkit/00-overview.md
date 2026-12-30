# Review of the tech toolkit, 2026-12-29

Thirteen proposals for `toolkits/dotnet/tech`. Each one is built and tested in a temporary worktree, commit `ce28ef26`, on top of `main`
at `b100278c` and the analyzer that was uncommitted at that time. A separate reviewer checked each component,
and another one checked all proposals together. I reproduced their findings before I used them.

## State after the review

| Proposal                                                               | Commit on `main`                                                                 |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [8. Failed unit of work](08-refuse-to-commit-a-failed-unit-of-work.md) | `b00b3ca1`                                                                       |
| [9. Save of an aggregate](09-save-an-aggregate-in-two-steps.md)        | `fb2703af`, as two plain steps. `SaveAggregate` is withdrawn.                    |
| [10. Link to a created resource](10-link-to-the-named-version.md)      | `2fbd17e9`, and `8bbf82a7` for the rule `TECH102`                                |
| [1. Value objects in JSON](01-value-objects-in-json.md)                | `24a12436`                                                                       |
| [4. One failure handler](04-one-handler-for-every-failure.md)          | `b5af089d`                                                                       |
| [7. Tracking of aggregates](07-track-aggregates-in-one-table.md)       | `82167312`                                                                       |
| [12. Small fixes](12-small-fixes.md)                                   | `73486fb4`                                                                       |
| [6. Value objects in OpenAPI](06-openapi-of-value-objects.md)          | `42d1ab72`, extended to nullable value objects and list items                    |
| [5. Decorators](05-decorate-when-created.md)                           | `337f51ad`, with a startup error for event and query handlers registered by hand |
| [13. `with` and its statement](13-give-with-its-statement.md)          | `ded9d051`                                                                       |
| [2. TECH101](02-default-value-object-analyzer.md)                      | `5d4907ff`                                                                       |
| [3. `ToDomainModel`](03-remove-to-domain-model.md)                     | `5d4907ff`                                                                       |
| [11. `MessageHandler`](11-remove-message-handler.md)                   | rejected: message, command and query handlers stay                               |

No proposal is open. The sections below describe the state before they were adopted.

## Second check of the other ten

On 2026-12-29 I applied the other ten proposals to `main` at `8bbf82a7`: commit `a325c8ad`, worktree `.claude/worktrees/reanalysis`. Then I ran their
new tests against the source of `main`, to see which mistakes are still there. The proposals are in the order in which I would adopt them.

| Proposal                                                         | Still needed | What changed                                                                                     | Breaking                      |
| ---------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------ | ----------------------------- |
| [1. Value objects in JSON](01-value-objects-in-json.md)          | yes          | nothing                                                                                          | one detail                    |
| [4. One failure handler](04-one-handler-for-every-failure.md)    | yes          | nothing                                                                                          | category of log entries       |
| [7. Tracking of aggregates](07-track-aggregates-in-one-table.md) | in part      | **rewritten**: one half is on `main`, the new comparison of rows is withdrawn, three bugs remain | rows are classes              |
| [12. Small fixes](12-small-fixes.md)                             | yes          | point 8 was missing in the document                                                              | schema names of generic types |
| [6. Value objects in OpenAPI](06-openapi-of-value-objects.md)    | yes          | nothing                                                                                          | no                            |
| [5. Decorators](05-decorate-when-created.md)                     | yes          | nothing                                                                                          | registrations by hand         |
| [13. `with` and its statement](13-give-with-its-statement.md)    | yes          | a stronger case: nothing in this repository uses `With` any more                                 | `With` takes its statement    |
| [2. TECH101](02-default-value-object-analyzer.md)                | in part      | the note about tests is already in the README                                                    | no                            |
| [11. `MessageHandler`](11-remove-message-handler.md)             | yes          | nothing                                                                                          | yes                           |
| [3. `ToDomainModel`](03-remove-to-domain-model.md)               | yes          | nothing; it still has no caller                                                                  | yes                           |

## Your decisions

1. **`UnfixableDomainError`** ([4](04-one-handler-for-every-failure.md)). Decided: five classes instead of two. `InvalidValueError` (400)
   and `OperationRefusedError` (422) are a `DomainError`. `CorruptedDataError` and `ImpossibleStateError` are a 500 of their own type, and `DesignError`
   stays a plain 500.
2. **Command and query handlers** ([11](11-remove-message-handler.md)). Decided: they stay, and so does `MessageHandler`.
3. **Numbers for enums in parameters** ([12](12-small-fixes.md)). Decided: they stay refused. The check costs about 0.2 µs per enum parameter
   and nothing for other endpoints.
4. **Values of clients in the log** ([12](12-small-fixes.md)). Decided: the log names the members and the codes of a refused input, and
   no value.

## Result

| Suite                       | Tests on `main` | With the ten proposals | New tests that fail on `main` |
| --------------------------- | --------------- | ---------------------- | ----------------------------- |
| Core                        | 188             | 225                    | 31                            |
| Api, on .NET 10 and .NET 11 | 65              | 88                     | 10                            |
| Persistence                 | 411             | 436                    | 17                            |

All of them pass with the proposals, and so do the 187 tests of the BDD toolkit and the 171 specs of the example application, built against local
packages. The number of failures in Persistence does not contain the tests of `with`, because they do not compile on `main`. The source of the toolkit gets
about 270 lines shorter.

The mutation scores of the first review were measured on the prototype, commit `ce28ef26` in the worktree `.claude/worktrees/tech-toolkit-review`, and
were not repeated: core 80.4 % to 86.7 %, Api 59.3 % to 80.1 %, Persistence 83.7 % to 82.5 %.

The documents show the code that matters. For the complete change of a part, ask Git, for example
`git diff 8bbf82a7 a325c8ad -- toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Api`. The worktrees are removed and the commits have no branch, so Git
deletes them at some time. The README changes are not in `a325c8ad`, except the one of proposal 13.

## Components without a proposal

Cancellation, time, validation of inputs, database connections, `RowLists`, the constants of the SQL DSL, `SQL102` and the overloads for up to
16 columns. The overloads are about 900 lines. I found no shorter way that keeps the types of `In(query)`, `Union` and
`insert … select`.
