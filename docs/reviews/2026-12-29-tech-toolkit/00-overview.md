# Review of the tech toolkit, 2026-12-29

Thirteen proposals for `toolkits/dotnet/tech`. Each one is built and tested in a temporary worktree, commit `ce28ef26`, on top of `main`
at `b100278c` and the analyzer that was uncommitted at that time. A separate reviewer checked each component,
and another one checked all proposals together. I reproduced their findings before I used them.

## State after the review

- **Proposal 8** is applied on `main`, commit `b00b3ca1`.
- **Proposal 9** is new, and applied on `main` by the commit that adds these documents. `SaveAggregate` is withdrawn: two plain steps do the
  same with no code in the toolkit.
- **Proposal 10** is applied on `main`, together with one form of `ToString` for each value object over one value.
- **Proposal 13** holds the changes of the SQL DSL that were part of the old proposal 9. It is not applied. It is built on `main` at
  `0156ba98`, commit `a69b5b7d`, in the worktree `.claude/worktrees/save-aggregate`.
- **Proposal 7** was written before `0156ba98`, which already maps the rows from the root. That settles decision 3 and changes the code that
  the proposal starts from, so check it again before you use it.
- Commit `ce28ef26` and the results below still contain `SaveAggregate`.

## Proposals

| Document                                                               | What it gives                                                            | Breaking                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------- |
| [8. Failed unit of work](08-refuse-to-commit-a-failed-unit-of-work.md) | a use case no longer reports success when its work is lost or half saved | lost saves throw              |
| [9. Save of an aggregate](09-save-an-aggregate-in-two-steps.md)        | an added row can take the unique value of a removed one; simpler SQL     | no                            |
| [10. Link to a created resource](10-link-to-the-named-version.md)      | no 500 after a commit; no `.Value` and no `version` in the call          | no                            |
| [4. One failure handler](04-one-handler-for-every-failure.md)          | one place for all answers; members named as in the JSON                  | category of log entries       |
| [5. Decorators](05-decorate-when-created.md)                           | decorators work in any order of registration                             | registrations by hand         |
| [7. Tracking of aggregates](07-track-aggregates-in-one-table.md)       | one table instead of three; a short comparison of rows                   | rows are classes              |
| [1. Value objects in JSON](01-value-objects-in-json.md)                | the right member in an error; value objects as keys                      | one detail                    |
| [6. Value objects in OpenAPI](06-openapi-of-value-objects.md)          | the schema of the framework for the wrapped value                        | no                            |
| [12. Small fixes](12-small-fixes.md)                                   | nulls of NodaTime, OpenAPI names, strict parameters, secret files        | schema names of generic types |
| [13. `with` and its statement](13-give-with-its-statement.md)          | 264 lines less; statements that are always wrong are refused             | `With` takes its statement    |
| [2. TECH101](02-default-value-object-analyzer.md)                      | fewer false reports, two more cases found                                | no                            |
| [11. `MessageHandler`](11-remove-message-handler.md)                   | removal of a type that nobody calls                                      | yes                           |
| [3. `ToDomainModel`](03-remove-to-domain-model.md)                     | removal of a method that nobody needs                                    | yes                           |

The order is the one in which I would adopt them. The first three fix lost or wrong data, or an error after a commit.

The documents show the code that matters. For the complete change of a part, ask Git, for example
`git diff b100278c ce28ef26 -- toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence`. The commits have no branch, so they last
only as long as the worktree `.claude/worktrees/tech-toolkit-review`.

## Your decisions

1. **A caught failure of a nested unit of work** ([8](08-refuse-to-commit-a-failed-unit-of-work.md)). Settled by `b00b3ca1`: the whole commit is refused.
2. **`UnfixableDomainError`** ([4](04-one-handler-for-every-failure.md)). Do you need two kinds of domain errors?
3. **State changes** ([7](07-track-aggregates-in-one-table.md)). Settled by `0156ba98`: one mapping that sees the state of the root.
4. **Command and query handlers** ([11](11-remove-message-handler.md)). Nothing outside of tests calls them.
5. **Numbers for enums in parameters** ([12](12-small-fixes.md)). Refusing `?status=1` costs about 75 lines.
6. **Values of clients in the log** ([12](12-small-fixes.md)). Validation messages can quote the input.

## Result

| Suite                                                    | Tests before | Tests now | Mutation score before | Now    |
| -------------------------------------------------------- | ------------ | --------- | --------------------- | ------ |
| Core                                                     | 169          | 208       | 80.4 %                | 86.7 % |
| `TECH101` analyzer (tests in the core suite)             |              |           | 72.1 %                | 74.5 % |
| Api, on .NET 10 and .NET 11                              | 65           | 88        | 59.3 %                | 80.1 % |
| Persistence, the files that changed                      | 402          | 445       | 83.7 %                | 82.5 % |
| Generators and `SQL102` (tests in the Persistence suite) |              |           | 70.7 %                | 73.5 % |

All of them pass, and so do the 187 tests of the BDD toolkit and the 170 specs of the example application, which I built against local
packages of the changed toolkits.

The score of Persistence did not rise. It was measured before the last seven tests. Five of them close the gaps it showed, and two
belong to a later change of proposal 8. I repeated two of its surviving mutants by hand, and both are found now. Many of the others look out of reach for the tool: it seems not to switch code that runs only
once per process, such as the NodaTime mapping and the registration of services, and a third one that I repeated by hand was found although
the report says it survived. The rest are mostly texts of error messages.

The source of the toolkit has about 145 lines less in total, with `SaveAggregate` included. The example application has about 45 lines
less.

## Components without a proposal

Cancellation, time, validation of inputs, database connections, `RowLists`, the constants of the SQL DSL, `SQL102` and the overloads for up to
16 columns. The overloads are about 900 lines. I found no shorter way that keeps the types of `In(query)`, `Union` and
`insert … select`.
