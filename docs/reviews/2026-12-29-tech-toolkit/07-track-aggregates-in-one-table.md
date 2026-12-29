# 7. Track aggregates in one table, refuse two rows with one key

**Component:** `TrackingRepository`, `CollectionChanges`, `RowChangesParameters`.
**Kind:** bug fixes and a small simplification. **Breaking:** rows must be classes, and a computed property is no longer sent as a column.

This document was rewritten after a second check on `main` at `8bbf82a7`. See [what changed](#what-changed-since-the-first-version).

## What is wrong today

1. **A rollback is not always noticed.** The repository asks for the notice only in its own `Execute` methods. The documentation of
   `Cancellation` says "Pass it to every command you run yourself", but a repository whose `Insert` runs such a command keeps the aggregate
   tracked after the rollback. The next save updates a row that does not exist and throws a false `ConcurrentChangeException`.
2. **A bug in an aggregate looks like a conflict of the client.** Two current rows with one key are not refused in every case. Stored `[1]`
   and current `[1, 1']` give "one added". The insert then violates the primary key, and the client gets 409 "The resource already exists",
   logged only as information.
3. **A computed property on a row breaks every save.** `WithColumns` sends every readable property, also `public OrderId Id => new(OrderId)`,
   and Npgsql cannot write that type. The table generator takes only the parameters of the primary constructor, so the two disagree on what a
   column is. `OrderRow` of the example has a method `GetMaxTotalCost()`, where a property would be natural.
4. **Two tables say one thing.** `_tracked` and `_untracked` together tell whether an aggregate is unknown, tracked, or known but no longer
   tracked.

## Proposal

**`Save`, `Remove`, `Load` and `ToTrackedAggregate` ask for the notice themselves**, so whatever command a repository runs, a tracked aggregate
is forgotten after a rollback. This fixes point 1, and `Transaction()` goes away. My first version left out `ToTrackedAggregate`, and an aggregate
that a repository read with its own query stayed tracked. One table is
enough, where `null` is the third state:

```csharp
// Null for an aggregate that was loaded or saved before, but is no longer tracked: saving it must not insert it.
// Loads of one scope may run at the same time, and this table is thread-safe.
private readonly ConditionalWeakTable<TAggregate, Tracked?> _known = [];

public async Task Save(TAggregate aggregate)
{
    StopTrackingOnRollback();
    if (!_known.TryGetValue(aggregate, out var tracked))
    {
        if (!HasChanges(aggregate, tracked: null))
            throw new DesignError($"{AggregateName} was not loaded by this repository and has no new state changes to save.");

        var rows = ToRows(aggregate, FirstVersion);
        await Insert(rows);
        TrackSaved(aggregate, rows, insertedIn: _currentTransaction);
        return;
    }

    if (tracked is null)
        throw new DesignError($"{AggregateName} was removed, or its transaction was rolled back. Load it again.");
    if (!HasChanges(aggregate, tracked))
        return;
    …
```

**`CollectionChanges` keeps its algorithm** and gets one check at the end. It costs nothing when no row was added:

```csharp
/// <summary>An added item with the key of a stored one is the second current item with that key.</summary>
public void RefuseAddedWithAKeyOf(IReadOnlyList<T> stored, Func<T, TKey> keyOf)
{
    if (_currentOutOfStep is not { Count: > 0 } added)
        return;

    foreach (var before in stored)
    {
        if (added.ContainsKey(keyOf(before)))
            throw TwoWith(keyOf(before));
    }
}
```

Two added rows with one key throw the same `DesignError`. The shortcut for an empty stored list goes away, because it skipped this check.

**`WithColumns` takes only properties with a setter**, which the parameters of a record have, and rows must be classes. A struct row failed at
run time before.

## What changed since the first version

- **State changes are settled.** `0156ba98` maps the rows once from the root and moved the count of the saved state changes into `Tracked`.
  `StateChangeRepository` has no table of its own any more.
- **The short `CollectionChanges` with one dictionary is withdrawn.** Its best argument was a shortcut for a child list that is the same
  object as the stored one. Since `0156ba98`, `ToRows` creates each list again, so the shortcut never applies. What remains is a slower
  comparison:

| Rows, time and memory | `main`           | One dictionary (withdrawn) | Proposal      |
| --------------------- | ---------------- | -------------------------- | ------------- |
| 100, nothing changed  | 2 µs, 0.1 KB     | 10 µs, 4.3 KB              | 2 µs, 0.1 KB  |
| 100, one changed      | 2 µs, 0.2 KB     | 10 µs, 4.3 KB              | 2 µs, 0.2 KB  |
| 100, one added        | 2 µs, 0.4 KB     | 10 µs, 4.3 KB              | 4 µs, 0.5 KB  |
| 1000, nothing changed | 17–20 µs, 0.1 KB | 97 µs, 40 KB               | 16 µs, 0.1 KB |
| 1000, one added       | 17–21 µs, 0.4 KB | 98 µs, 40 KB               | 41 µs, 0.5 KB |

Release, .NET 10, median of 15 rounds, key `(string, string)`, new rows and lists on both sides.

## Rejected on the way

- **A `Dictionary` in place of the weak table.** It is the fastest, but it breaks `Task.WhenAll(orders.Find(a), orders.Find(b))`, which works
  today: 77 of 4000 scopes lost an aggregate or threw.
- **One table by id** (identity map). It breaks "two loads, save only the first", which is legal today.
- **Repeatable read instead of the second `select version`.** Loading a root with 10 items took 205 µs with the version check and 341 µs in a
  repeatable read transaction. Keep the version check.

## Verified

Built on `main` at `8bbf82a7`, commit `a325c8ad`, worktree `.claude/worktrees/reanalysis`. The change adds 47 lines and removes 35. All 436 tests of
the Persistence package pass, and so do the 171 specs of the example application. These tests fail on `main`:

- `An_entity_that_the_repository_inserted_with_a_command_of_its_own_is_forgotten_after_a_rollback`
- `Two_current_items_with_one_key_are_a_design_error`
- `Every_public_property_with_a_setter_is_one_array_named_prefix_and_property`

`A_second_current_item_with_a_key_is_refused_wherever_it_stands` puts a second row at a random place, 5000 times.
