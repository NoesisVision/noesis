# 9. Save an aggregate in two steps

**Component:** repositories of aggregates with child tables, README. **Kind:** simplification and a bug fix.
**Breaking:** nothing. No source file of the toolkit changes.

This document replaces the earlier proposal 9, the function `SaveAggregate`. [What was wrong with it](#why-not-saveaggregate) is below. The
other parts of that proposal, which concern the SQL DSL alone, are now [proposal 13](13-give-with-its-statement.md).

Applied on `main` by the commit that adds this document. "Today" below means the code before it.

## What is wrong today

The README and both repositories of the example save the root and its child rows in one statement, a `with` of up to four changes.

1. **It can fail for a correct aggregate.** PostgreSQL runs the changes of one `with` in any order. Take a basket whose places are
   unique: item `b` leaves place `B1`, and a new item `d` takes it. The save fails with 23505, because `d` is inserted before `b` is
   deleted. I reproduced this on the current code.
2. **It is hard to read.** Each change must join `root`, only to run when the version matched. The result is a count that stands for "the
   version matched".
3. **The root has two updates**, one alone and one inside the `with`, and the code chooses between them.

The one-statement form has one purpose: a refused version check must not write child rows. Updating the root first and asking for the
result gives the same, without the `with`.

## Proposal

```csharp
protected override async Task<bool> UpdateIfVersionMatches(OrderHeader.Rows tracked, OrderHeader.Rows current)
{
    if (await Execute(UpdateHeader, current.Root) != 1)
        return false;

    var changes = CollectionChanges.Between(tracked.Notes, current.Notes, note => note.Id);
    if (!changes.IsEmpty)
        await Execute(SaveNotes, new DynamicParameters(new { current.Root.Id }).WithChanges("Notes", changes));

    return true;
}
```

`UpdateHeader` is the plain update that checks the version. `SaveNotes` holds three statements, sent in one call:

```csharp
private static Statement BuildNotesSave()
{
    var removed = ArrayParams<OrderNoteRow>("RemovedNotes");
    var changed = StoredNotes.Unnest("ChangedNotes", "changed_note");
    var added = StoredNotes.Unnest("AddedNotes", "added_note");
    return Batch(
        DeleteFrom(StoredNotes)
            .Where(StoredNotes.OrderId == Row.Id && StoredNotes.Id == Any(removed.Of(note => note.Id))),
        Update(StoredNotes)
            .Set(StoredNotes.ModifiedOn, changed.Columns.ModifiedOn)
            .Set(StoredNotes.Text, changed.Columns.Text)
            .From(changed)
            .Where(StoredNotes.OrderId == Row.Id && StoredNotes.Id == changed.Columns.Id),
        InsertInto(StoredNotes, StoredNotes.Row).Select(Select(added.Columns).From(added)));
}
```

The same as SQL text, for a repository without the DSL:

```sql
delete from basket_items where basket_id = @Id and sku = any(@RemovedItemsSku);

update basket_items as stored set quantity = item.quantity
from unnest(@ChangedItemsSku, @ChangedItemsQuantity) as item (sku, quantity)
where stored.basket_id = @Id and stored.sku = item.sku;

insert into basket_items (basket_id, sku, quantity)
select @Id, item.sku, item.quantity
from unnest(@AddedItemsSku, @AddedItemsQuantity) as item (sku, quantity);
```

The rule for the README: **remove, change, add.** With nested child tables, remove children before their parents and add them after.

## Why it is safe

- **Version does not match:** the first command updates no row, and nothing else is sent.
- **Two saves at the same time:** the updated root row stays locked until the end of the transaction. The second save waits, and then its
  version does not match.
- **A child statement fails:** the exception leaves the unit of work, and all of it rolls back. If the work catches the exception,
  [proposal 8](08-refuse-to-commit-a-failed-unit-of-work.md) refuses the commit.

**One limit.** If the token is canceled between the two commands, and the work catches the `OperationCanceledException` and goes on, the
root is saved without its child rows. No statement has failed, so proposal 8 does not see it. One statement does not have this gap. It breaks
rule 6 of proposal 8 for the code that uses a unit of work, and it needs a caught cancellation, so I accept it.

## Performance

One save that removes one item, changes two and adds one, for an order of 20 items. 4000 saves of each kind in turn, PostgreSQL 19 on the
same computer, where one round trip takes 95 µs. Medians:

| Save                       | As PostgreSQL chooses | With generic plans forced |
| -------------------------- | --------------------- | ------------------------- |
| One `with`, today          | 508 µs                | 287 µs                    |
| Two steps                  | 528 µs                | 395 µs                    |
| `SaveAggregate`, withdrawn | 332 µs                | 315 µs                    |

- **The cost is one more round trip**, and only for a save that changes child rows. With a database that is 0.5 ms away, such a save takes
  about 0.5 ms longer. A save of the root alone sends one command, as today.
- PostgreSQL plans a statement with `unnest` again on each run, because it expects a better plan from the real arrays. This is most of the
  difference between the two columns. I do not propose to force generic plans, because that setting affects every query of the connection.

## Why not `SaveAggregate`

The earlier proposal wrote the `with` for the repository, with a fixed order and a check of the written rows.

- **It solved a problem that the one statement creates.** Three statements in a row have an order. No subqueries that count rows are
  needed to force it.
- **Its speed was a coincidence.** I reported 343 µs against 518 µs without a cause. The cause: its extra subqueries raise the estimated cost,
  and PostgreSQL then happens to keep one plan. With the same plan mode for both, it is slower than the `with` written by hand.
- **One of its reasons was wrong.** I wrote that the example forgets removed items. An `Order` has no state change that removes an item, so
  there is nothing to forget.
- **It costs more than it saves.** It needs about 150 lines in the toolkit, an interface in the generated tables, and generated SQL of about
  40 lines that nobody would want to debug. Only the two repositories of the example would use it today.

What it gave and this proposal does not: a check that every passed child row was written. A child row can only be missing when another writer
changed it without a new version of the root, which the README already forbids. If you want the check, compare the result of the second
`Execute` with the number of passed rows: Npgsql returns the sum for all three statements.

Nothing forces an author to write the `delete`, either. A test that removes a child row, saves and loads shows it.

## Verified

- `A_row_takes_the_place_of_a_removed_one_in_a_unique_index` fails with the `with` of today and passes with the three statements.
- The repositories of the tests, `BasketRepository` and `DocumentRepository`, use the two steps. The existing tests of refused saves, nested
  rows, concurrent changes and random edits pass without a change.
- All 411 tests of the Persistence package and the 171 specs of the example application pass.
- The example has 5 lines less. The README has 9 lines more, because it now shows the C# of the save and the same save in the DSL.
