# 13. Give `with` its statement, and refuse statements that are always wrong

**Component:** SQL DSL, table generator. **Kind:** simplification and bug fixes.
**Breaking:** `With(…)` takes its statement as an argument. A few statements that were always wrong are now refused.

These changes were part of [proposal 9](09-save-an-aggregate-in-two-steps.md). They do not depend on it. Built and tested without
`SaveAggregate` on `main` at `0156ba98`: commit `a69b5b7d`, worktree `.claude/worktrees/save-aggregate`. The change also applies to `main` at
`8bbf82a7` without a conflict, and the tests pass there.

## What is wrong today

1. **`With(…)` copies the DSL.** `StatementStart` repeats each `Select` and `InsertInto` overload, 328 lines, only so that a statement can
   follow the clause.
2. **A union cannot read the queries of `with`.** The clause goes into the first part. In `With(t).Select(…).UnionAll(…)`, the second part
   does not see `t` (42P01).
3. Smaller mistakes that the DSL lets through are listed [below](#mistakes-that-the-dsl-lets-through).

## Proposal: `With` takes the statement

```csharp
// today
With(recent).Select(recent.Columns.ClientId, Count()).From(recent).GroupBy(recent.Columns.ClientId)

// proposal
With([recent], Select(recent.Columns.ClientId, Count()).From(recent).GroupBy(recent.Columns.ClientId))
```

`With` and `WithRecursive` have three overloads each: for a query, for a change that returns rows, and for a change. `StatementStart`,
`StatementStart.Columns` and `WithClause` are deleted. The clause now belongs to the whole statement, so all parts of a union can read it.

```csharp
public static Query<TRow> With<TRow>(IEnumerable<CommonTable> tables, Query<TRow> query) => new(WithText("with", tables, query));

private static string WithText(string keyword, IEnumerable<RecursiveCommonTable> tables, Statement statement)
{
    var declarations = string.Join(",\n", tables.Select(table => table.Declaration));

    return declarations.Length > 0
        ? $"{keyword} {declarations}\n{statement.Text}"
        : throw new DesignError("A with needs at least one query.");
}
```

Since proposal 9 is applied, nothing in this repository uses `With` except the tests of the DSL. The change affects only your other code.

## Mistakes that the DSL lets through

| Statement                                                         | Without the fix                                 | Proposal                                        |
| ----------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `Cached(() => Select(…).Where(o.Status == Literal(Status)))`      | the first object's `Status` stays for all       | `DesignError`, as for a captured variable       |
| `c.Tags == Literal(Array.Empty<string>())`, `Set(c.Tags, …)`      | 42P18, or 42883 for `long[]`                    | the array keeps its type                        |
| `o.Status == Null`, `.NotIn("paid", Null)`, `.Between(1, Null)`   | never true, so no rows                          | `DesignError` that names `IsNull()`             |
| `Select(new { Name = c.Email })….OrderBy(row => Lower(row.Name))` | sorts by the column `name` of the table instead | `DesignError`; a named column alone still works |
| `[Table]` on a `file` record, or inside a `file` type             | the generator crashes (CS8785)                  | `SQL101`                                        |
| `[Table]` on a record with a parameter `Columns`, `Row`, `All`, … | CS0102, or a hidden member for `All` and `As`   | `SQL101` that names the parameter               |
| `[Table]` in `namespace Shop.@event`                              | the generator crashes (CS8785)                  | works                                           |

`OrderBy` builds a key that is not a plain column a second time, with columns under another name. This shows whether the key reads a column of
the result, so keys over the tables and `Position(1)` still work.

The cache recognizes a lambda of the first row by its class. The compiler makes a class for a lambda without captures; a lambda that uses only
`this` is a method of your own class:

```csharp
private static bool IsWithoutCaptures(Type closure) =>
    closure.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
    && closure.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic).Length == 0;
```

## Known limits, not changed

- `With([a], With([b], …))` compiles and fails in PostgreSQL.
- Two changed rows that swap a unique value still collide, because PostgreSQL checks a unique index row by row. Declare the constraint
  `deferrable`.
- Columns of type `string[]` or `Jsonb` cannot be passed with `WithChanges`: Npgsql has no array of arrays with different lengths.
- `SQL102` also reports some values that never change, such as `Status.Placed.ToString()`. Write `Literal(…)` around them.

## Verified

- Each row of the table has a test that fails on the DSL of `main`, 8 failures in total.
- `Both_sides_of_a_union_read_the_queries_of_with` covers the union.
- All 439 tests of the Persistence package pass, and so do the 171 specs of the example application.
- The source has about 260 lines less.
