# 7. Track aggregates in one table, compare rows with one dictionary

**Component:** `TrackingRepository`, `StateChangeRepository`, `CollectionChanges`, `RowChangesParameters`.
**Kind:** simplification and bug fixes. **Breaking:** no public signature changes, except that rows must be classes.

## What is wrong today

1. **Three tables say one thing.** `TrackingRepository` keeps two `ConditionalWeakTable`s and `StateChangeRepository` a
   third one, only to tell whether an aggregate is unknown, tracked, or known but no longer tracked.
2. **`CollectionChanges` is about 100 lines** of a walk over both lists that steps over single differences and falls back to
   two dictionaries. A reader must prove for each branch that no row gets lost.
3. **A bug in an aggregate looks like a conflict of the client.** Two current rows with one key are not refused in every case.
   Stored `[1]` and current `[1, 1']` give "one added". The insert then violates the primary key, and the client gets 409
   "The resource already exists", logged only as information.
4. **A rollback is not always noticed.** The repository asks for the notice in its own `Execute` methods. The documentation of
   `Cancellation` says "Pass it to every command you run yourself", but a repository whose `Insert` runs such a command keeps
   the aggregate tracked after the rollback. The next save gives a false `ConcurrentChangeException`.
5. **A computed property on a row breaks every save.** `WithColumns` sends every readable property, also
   `public OrderId Id => new(OrderId)`, and Npgsql cannot write that type. The table generator takes only the parameters of
   the primary constructor, so the two disagree on what a column is.

## Proposal

One table, where `null` is the third state:

```csharp
// Null for an aggregate that was loaded or saved before, but is no longer tracked: saving it must not insert it.
// Loads of one scope may run at the same time, and this table is thread-safe.
private readonly ConditionalWeakTable<TAggregate, Tracked?> _known = [];

private protected sealed record Tracked(TRows Rows, object? InsertedIn, int SavedStateChanges);
```

`Save` reads like its description:

```csharp
public async Task Save(TAggregate aggregate)
{
    StopTrackingOnRollback();
    if (!_known.TryGetValue(aggregate, out var tracked))
    {
        var rows = ToRows(aggregate, FirstVersion);
        await Insert(rows);
        TrackSaved(aggregate, rows, insertedIn: _currentTransaction);
        return;
    }

    if (tracked is null)
        throw new DesignError($"{AggregateName} was removed, or its transaction was rolled back. Load it again.");
    if (!HasChanges(aggregate, tracked))
        return;

    var current = ToRows(aggregate, tracked.Rows.Version + 1);
    if (!await UpdateIfVersionMatches(tracked.Rows, current))
        throw SaveRefusal(tracked.Rows);

    TrackSaved(aggregate, current, tracked.InsertedIn);
}
```

`StateChangeRepository` keeps no table. It overrides two members:

```csharp
private protected override bool HasChanges(TAggregate aggregate, Tracked tracked) =>
    StateChangesOf(aggregate) > tracked.SavedStateChanges;

private protected override int StateChangesOf(TAggregate aggregate) => aggregate.NewStateChanges.Count;
```

The comparison of rows:

```csharp
if (ReferenceEquals(stored, current))
    return new CollectionChanges<T>(Added: [], Changed: [], Removed: []);

// Null once a current item has the key.
var storedByKey = stored.ToDictionary(keyOf, T? (item) => item);
List<T> added = [], changed = [];
foreach (var now in current)
{
    var key = keyOf(now);
    if (!storedByKey.TryGetValue(key, out var before))
        added.Add(now);
    else if (before is null)
        throw new DesignError($"Two current items have the key {key}.");
    else if (!EqualityComparer<T>.Default.Equals(before, now))
        changed.Add(now);

    storedByKey[key] = null;
}

return new CollectionChanges<T>(added, changed, [.. storedByKey.Values.OfType<T>()]);
```

`WithColumns` takes only properties with a setter, which the parameters of a record have, and rows must be classes. A struct row
failed at run time before.

## Performance

| Measured, one row of n changed, key `(Guid, string)` | Today          | Proposal         |
| ---------------------------------------------------- | -------------- | ---------------- |
| 10 rows                                              | 1.0 µs, 0.2 KB | 2.1 µs, 1 KB     |
| 100 rows                                             | 4.8 µs, 0.2 KB | 10.6 µs, 5.2 KB  |
| 1000 rows                                            | 53 µs, 0.2 KB  | 114 µs, 49 KB    |
| 100 rows, the same list (a save of the root alone)   | 5.0 µs, 0.1 KB | 0.03 µs, 0.04 KB |

**The comparison gets slower when a row changed.** One committed save takes about 1000 µs, so the difference for 100 rows is
below 1 %. In exchange, the code is short enough to check by reading and refuses the mistake of point 3. If your aggregates
have thousands of child rows, keep the current algorithm.

## Rejected on the way

- **A `Dictionary` in place of the weak table.** It is the fastest and I built it first. The reviewer showed that it breaks
  `Task.WhenAll(orders.Find(a), orders.Find(b))`, which works today: 77 of 4000 scopes lost an aggregate or threw.
- **One table by id** (identity map). It breaks "two loads, save only the first", which is legal today.
- **Repeatable read instead of the second `select version`.** Loading a root with 10 items took 205 µs with the version check
  and 341 µs in a repeatable read transaction. Keep the version check.

## Verified

- New tests: `Entities_loaded_at_the_same_time_are_all_tracked`,
  `An_entity_that_the_repository_inserted_with_a_command_of_its_own_is_forgotten_after_a_rollback`,
  `After_the_rollback_of_a_removal_every_entity_must_be_loaded_again`,
  `Two_current_items_with_one_key_are_a_design_error`, `Two_stored_items_with_one_key_are_refused`. The first three fail when
  the matching line of the proposal is taken out.
- The suite of the Persistence package passes, with the random comparison against a reference implementation.

## Your decision: two `Apply` methods

**Settled:** `0156ba98` maps the rows once from the root, with the rows nested in it. The text below is the reasoning from before.

A root with state changes and its repository both write down what each change does. When the two differ, nothing fails: the rules
run on one state and the database keeps the other. The README asks for a test of it. A simpler contract would map the rows once
from the root and use the state changes only to tell whether there is something to save:

```csharp
protected abstract TRows ToRows(TAggregate aggregate, TRows? tracked, int version);
```

The price is that the repository must see the state of the root, for example through internal getters. This is a sketch that I did
not build. If you want to keep the state of the root private, keep the two methods and the test.
