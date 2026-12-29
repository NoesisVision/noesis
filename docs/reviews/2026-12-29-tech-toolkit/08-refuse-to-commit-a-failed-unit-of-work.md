# 8. Refuse to commit a failed unit of work

**Component:** `UnitOfWork`, `ScopeTransaction`, `InTransaction`.
**Kind:** fixes of lost writes. **Breaking:** the four cases below, which lost or half saved data without an error, now throw.

Applied on `main`, commit `b00b3ca1`. "Today" and "the current code" below mean the code before it.

## In short

A unit of work promises: when it returns, everything is saved; when it throws, nothing is. In four cases it breaks the promise today.

| Case                                                                                                                      | Caller gets | Database has               |
| ------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------- |
| [1. The work catches a database error](#case-1-the-work-catches-a-database-error)                                         | success     | **nothing**                |
| [2. The same in a one-off transaction](#case-2-the-same-in-a-one-off-transaction)                                         | success     | **nothing**                |
| [3. The work catches the failure of a nested unit of work](#case-3-the-work-catches-the-failure-of-a-nested-unit-of-work) | success     | **half of the nested one** |
| [4. A unit of work ends while a nested one still runs](#case-4-a-unit-of-work-ends-while-a-nested-one-still-runs)         | success     | **only the outer one**     |

The common cause: `Execute` takes "the delegate returned" as proof that everything succeeded. It asks neither the database nor the nested
units of work. After the change, each case throws and saves nothing. One variant of case 4 differs, and is described there.

I ran every example below against PostgreSQL 19, on the current code and on the proposal. In the examples, `Write` runs a statement in the
transaction of the scope:

```csharp
async Task<int> Write(string sql, object? parameters = null) =>
    await (await transactions.GetCurrent()).ExecuteAsync(sql, parameters, cancellation);
```

## The cases

### Case 1: the work catches a database error

A registration writes an audit entry and a customer. A known email is an expected result, so the code catches the unique violation:

```csharp
await unitOfWork.Execute(async () =>
{
    await Write("insert into audit (entry) values ('registration')");
    try
    {
        await Write("insert into customers (email) values (@email)", new { email });
        return "registered";
    }
    catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        return "already registered";
    }
});
```

What happens for an email that exists:

1. The first `insert` succeeds. The second one fails, and PostgreSQL marks the **whole transaction** as failed, not only the statement.
2. The code catches the exception and returns. For the unit of work this is a success, so it commits.
3. PostgreSQL cannot commit a failed transaction. It rolls back and answers `ROLLBACK` instead of `COMMIT`, which is not an error.
4. Npgsql does not report the different answer. `Execute` returns "already registered".

|          | Result                                                             | Audit entries |
| -------- | ------------------------------------------------------------------ | ------------- |
| Today    | returns "already registered"                                       | **0**         |
| Proposal | throws `PostgresException` 25P02, "current transaction is aborted" | 0             |

An import shows the same defect with a bigger loss. It catches the error of each row and counts:

```csharp
foreach (var email in emails) // the third of five is not valid
{
    try
    {
        await Write("insert into customers (email) values (@email)", new { email });
        imported++;
    }
    catch (PostgresException)
    {
        skipped++;
    }
}
```

Today it returns "imported 2, skipped 3" and saves **no row**. After the third row, PostgreSQL also refuses the two valid ones that follow,
and the commit then drops the first two.

An `OperationCanceledException` has the same effect. A query with its own time limit that is canceled and caught also leaves a failed
transaction behind.

**How to write it.** Do not let the statement fail:

```csharp
var added = await Write("insert into customers (email) values (@email) on conflict do nothing", new { email });
return added == 1 ? "registered" : "already registered";
```

For the import, run one unit of work per row and catch outside of it: `try { await unitOfWork.Execute(() => Write(…)); }`. It then
imports 4 rows and skips 1. When a failure must be caught inside, set a savepoint before the statement and roll back to it:

```csharp
var transaction = await transactions.GetCurrent();
await transaction.SaveAsync("customer", cancellation);
try
{
    await Write("insert into customers (email) values (@email)", new { email });
    return "registered";
}
catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
{
    await transaction.RollbackAsync("customer", cancellation);
    return "already registered";
}
```

All three save the right rows, today and with the proposal.

### Case 2: the same in a one-off transaction

`connections.InTransaction` does not use `ScopeTransaction`. It has its own commit, with the same defect:

```csharp
await connections.InTransaction(async transaction =>
{
    await transaction.ExecuteAsync("insert into audit (entry) values ('registration')", null, cancellation);
    try
    {
        await transaction.ExecuteAsync("insert into customers (email) values (@email)", new { email }, cancellation);
        return "registered";
    }
    catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        return "already registered";
    }
});
```

|          | Result                           | Audit entries |
| -------- | -------------------------------- | ------------- |
| Today    | returns "already registered"     | **0**         |
| Proposal | throws `PostgresException` 25P02 | 0             |

It is a separate case because a fix in `ScopeTransaction` alone would miss it. The guard therefore belongs in the commit that both share.

### Case 3: the work catches the failure of a nested unit of work

An order is accepted even when its products are not in stock. The reservation is a unit of work of its own, for example a use case with the
`TransactionalUseCase` decorator:

```csharp
await unitOfWork.Execute(async () =>
{
    await Write("insert into orders (id, status) values (1, 'placed')");
    try
    {
        await ReserveStock(orderId: 1, ["book", "lamp"]); // unitOfWork.Execute inside
    }
    catch (OutOfStock)
    {
        await Write("update orders set status = 'waits for stock' where id = 1");
    }
    return "order accepted";
});
```

`ReserveStock` reserves one product after another. There are 5 books and no lamp, so it takes a book and then throws `OutOfStock`.

1. The nested `Execute` finds a running unit of work and only calls the delegate. It has no transaction of its own to roll back.
2. The exception passes through it. It leaves no trace that a part has failed.
3. No SQL statement has failed, so PostgreSQL sees a healthy transaction. The guard of case 1 cannot help here.
4. The outer one catches the exception, returns and commits. The commit includes the book.

|          | Result                   | Order             | Books in stock     |
| -------- | ------------------------ | ----------------- | ------------------ |
| Today    | returns "order accepted" | "waits for stock" | **4, one is lost** |
| Proposal | throws `DesignError`     | not saved         | 5                  |

`ReserveStock` alone would have rolled back. Whether it keeps its promise depends today on who calls it.

**How to write it.** Make "not in stock" a result instead of an exception, and write only when the whole reservation is possible:

```csharp
if (!await TryReserveStock(orderId: 1, ["book", "lamp"]))
    await Write("update orders set status = 'waits for stock' where id = 1");
```

This saves the order with "waits for stock" and leaves 5 books.

**What the proposal does not find.** If the code catches its own exception with no nested unit of work between, and no statement has failed,
the unit of work commits what was written before. The toolkit cannot tell this from a decision to go on. Rule 6 below covers it.

### Case 4: a unit of work ends while a nested one still runs

The first variant is a missing `await`:

```csharp
Task AddPoints() => unitOfWork.Execute(async () =>
{
    await Task.Delay(100, cancellation); // e.g. asks another service how many
    await Write("insert into points (customer, amount) values ('anna', 10)");
});

await unitOfWork.Execute(async () =>
{
    await Write("insert into orders (id, status) values (1, 'placed')");
    AddPoints(); // no await
    return "order accepted";
});
```

The second one awaits everything, but runs two units of work of one scope at the same time:

```csharp
await Task.WhenAll(
    unitOfWork.Execute(() => Write("insert into audit (entry) values ('order placed')")),
    AddPoints());
```

The one that starts first is the outer one, so the other joins it. Nobody planned a nested unit of work here.

1. The outer one ends first, commits and releases the transaction.
2. The nested one still runs. Its `Write` asks for the current transaction. There is none, so a **new one** begins.
3. The nested one ends. It is nested, so it leaves the commit to the outer one, which has already ended.
4. The end of the scope rolls the new transaction back. The only trace is a warning in the log.

|                   | Result                                               | Outer     | Points    |
| ----------------- | ---------------------------------------------------- | --------- | --------- |
| Today, no `await` | returns "order accepted", `AddPoints` completes too  | saved     | **lost**  |
| Today, `WhenAll`  | completes                                            | saved     | **lost**  |
| Proposal, both    | throws `DesignError`; the late `Write` throws it too | not saved | not saved |

**The variant that saves something.** When the second unit of work starts while the first one is already committing, the first one is saved,
because its work is complete and correct. The second one throws `DesignError`. The caller of `WhenAll` gets that error.

**How to write it.** Await one after the other. This saves both:

```csharp
await unitOfWork.Execute(() => Write("insert into audit (entry) values ('order placed')"));
await AddPoints();
```

For work that must run at the same time, give each task a DI scope of its own.

## Root causes

One wrong assumption is behind all cases: **"the delegate returned" means "the work succeeded and is saved"**. Three things decide about that,
and the code looks only at the first:

| What decides                                       | Who knows it | Looked at today |
| -------------------------------------------------- | ------------ | --------------- |
| Did the delegate return?                           | `Execute`    | yes             |
| Is the transaction still able to commit?           | PostgreSQL   | no              |
| Have all nested units of work succeeded and ended? | nobody       | no              |

Behind this are three separate causes in the code:

1. **The answer to the commit is not checked** (cases 1 and 2). `CommitAsync` does not throw when PostgreSQL rolls back instead. `psql` shows
   the answer that Npgsql keeps to itself: `COMMIT` in a failed transaction prints `ROLLBACK`.
2. **Joining leaves no trace** (case 3). A nested call is `if (_executing) return await work();`. The interface promises "rolls back when it
   throws" and "a nested call joins". One transaction cannot do both for a nested call without a savepoint. The code neither rolls back nor
   remembers that it should have.
3. **A flag cannot say who still runs, or that the unit of work has ended** (case 4). `_executing` is `true` or `false`. It does not count
   nested calls, and after the end the scope looks as if nothing had happened. `GetCurrent()` therefore begins a transaction that nobody owns.

## Rules of transaction handling

### What the toolkit guarantees

| Rule                                                                                                                          | Today          | Proposal |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------- | -------- |
| 1. **Success means saved.** `Execute` and `InTransaction` return only after the database confirmed the commit.                | no, cases 1, 2 | yes      |
| 2. **All or nothing.** When a nested unit of work or a statement fails, nothing is committed, also when the error was caught. | no, case 3     | yes      |
| 3. **Only the outermost one commits, and only after all nested ones have ended.**                                             | no, case 4     | yes      |
| 4. **An ended unit of work accepts nothing more**, neither a nested one nor a write.                                          | no, case 4     | yes      |
| 5. **Nothing leaks into the next one.** A new unit of work in the same scope has a new transaction and no old failure.        | yes            | yes      |
| 6. **The first error reaches the caller.** An error of the work is not replaced by an error of the rollback.                  | yes            | yes      |
| 7. **An unknown outcome is not a failure.** A connection lost during the commit gives `CommitOutcomeUnknownException`.        | yes            | yes      |
| 8. **Memory follows the database.** After a rollback, repositories forget what they tracked.                                  | yes            | yes      |

A savepoint is the only exception to rule 2: a statement that fails after it and is rolled back to it does not count as failed.

Rule 5 has a limit in the proposal. After a unit of work ended before a nested one, the scope accepts no further unit of work, because the
nested one could still write in it.

### What code that uses it must follow

1. **Begin the unit of work at the edge.** One decorator, `TransactionalUseCase` or `TransactionalEventHandler`, for each use case or event
   handler. Repositories and domain code only take part in it.
2. **Let errors leave the unit of work, and catch them outside.** (Cases 1–3.)
3. **An expected outcome is a result, not an exception.** Use `on conflict do nothing`, or check before you write. (Cases 1 and 3.)
4. **To go on after a failed statement, set a savepoint before it** and roll back to it. (Case 1.)
5. **Await everything, one after the other.** A scope has one transaction and one connection. Parallel work needs a scope for each task.
   (Case 4.)
6. **When you catch your own exception and go on, everything written before it will be saved.** Do it only when that is right. The toolkit
   cannot check this.
7. **What must stay after a failure goes into its own transaction**, `InTransaction`, for example a failed login attempt. It must not touch
   rows that the unit of work has written: it would wait for a lock that is released only after it ends.
8. **Leave the commit and the rollback to the unit of work.** Do not call them on the `DbTransaction`, except for a rollback to a savepoint.
9. **Mail, messages and calls of other systems do not roll back.** Do them after the commit, or save the intention to do them in the same
   transaction and send it later.
10. **Repeat the whole unit of work, in a new scope.** After a conflict or a serialization failure (40001), the loaded data is stale, so
    repeating only the last statement is wrong. After an unknown outcome, first check whether it was saved.

## Proposal

**Cause 1:** commit with a statement that a failed transaction refuses, in the same round trip. `InTransaction` commits through the same
method:

```csharp
// PostgreSQL answers the commit of a failed transaction with a rollback, and Npgsql does not report it. The
// savepoint fails in such a transaction, and also when there is no transaction any more.
await using var command = transaction.Connection!.CreateCommand();
command.CommandText = "savepoint before_commit; commit";
await command.ExecuteNonQueryAsync();
```

**Causes 2 and 3:** replace the flag with an object for the running unit of work. It knows whether a nested one failed or still runs, and
whether the unit of work has ended:

```csharp
public async Task<TResult> Execute<TResult>(Func<Task<TResult>> work)
{
    if (_outer is { } outer)
        return await outer.Join(work);

    var unit = _outer = new OuterUnitOfWork();
    try
    {
        var result = await work();
        unit.End();
        if (_transaction is not null)
            await _transaction.CommitOrReportUnknownOutcome();

        _onRollback = null;
        return result;
    }
    finally
    {
        // A nested one that still runs must not write in the next unit of work, so the scope accepts none.
        if (!unit.Abandon())
            _outer = null;
        await Release();
    }
}
```

```csharp
/// <summary>The unit of work that commits, unless a nested one that joined it failed or still runs.</summary>
private sealed class OuterUnitOfWork
{
    private int _nested;
    private bool _nestedFailed;
    private bool _ended;

    public async Task<TResult> Join<TResult>(Func<Task<TResult>> work)
    {
        RefuseWhenEnded();
        Interlocked.Increment(ref _nested);
        try
        {
            return await work();
        }
        catch
        {
            _nestedFailed = true;
            throw;
        }
        finally
        {
            Interlocked.Decrement(ref _nested);
        }
    }

    /// <summary>Refuses the commit when a nested one failed or still runs. From now on, none can join.</summary>
    public void End()
    {
        _ended = true;
        if (_nested > 0)
            throw new DesignError("The unit of work ended while a nested one still runs. Await every nested one.");
        if (_nestedFailed)
            throw new DesignError("A nested unit of work failed, so its changes and those of the outer one are not committed.");
    }

    /// <returns><c>true</c> when a nested one still runs.</returns>
    public bool Abandon()
    {
        _ended = true;
        return _nested > 0;
    }

    public void RefuseWhenEnded()
    {
        if (_ended)
            throw new DesignError("The unit of work has already ended. Await everything that it starts.");
    }
}
```

`GetCurrent()` begins with `_outer?.RefuseWhenEnded();`, so a late write fails where it is written instead of in a transaction that nobody
commits.

`System.Transactions.TransactionScope` treats a failed inner scope the same way: the outer one cannot complete.

## Performance

There is no additional round trip, so the distance to the database does not matter. The savepoint takes no transaction id, because nothing
is written after it. PostgreSQL parses and executes one more short statement.

Measured on a local PostgreSQL 19 with Npgsql 11. Latency is the median of 4000 commits. Throughput is the median of six runs of whole units
of work (open, begin, one statement, commit) with a pool of 60 connections:

| Transaction    | Measure               | `CommitAsync`    | `savepoint; commit` |
| -------------- | --------------------- | ---------------- | ------------------- |
| with an insert | latency of the commit | 957 µs           | 990 µs              |
| with an insert | 12 clients            | 6263 per second  | 6256 per second     |
| with an insert | 48 clients            | 15593 per second | 14851 per second    |
| read only      | latency of the commit | 97 µs            | 123 µs              |
| read only      | 12 clients            | 21539 per second | 20074 per second    |
| read only      | 48 clients            | 36025 per second | 32966 per second    |

With an insert, the difference at 48 clients (5 %) is smaller than the spread between runs. A read-only transaction shows the real cost of
the statement, 7 to 8 % of the throughput, but it is rare: at the default isolation level, a unit of work that writes nothing begins no
transaction. `select 1` followed by `CommitAsync` needs one more round trip.

The object for the outer unit of work is one small allocation for each unit of work; I did not measure it separately.

## Rejected on the way

- **`select 1; commit`**, the first proposal of the reviewer. It detects a failed transaction, but it accepts one that the work itself
  rolled back, and the current code refuses that. My test found it.
- **A counter and a flag in `ScopeTransaction`**, the first version of this document. The examples above showed two holes in it. A unit of work
  that joined during the commit was still lost. A nested one left over from an ended unit of work lowered the counter of the next one,
  which could then commit half of its work.

## Verified

- Nine new tests in `ScopeTransactionTests`. Seven fail on the current code: six because of the cases above, and one because a transaction
  that the work ended itself is now refused with another type of exception. The other two keep what works today: the outer unit of work
  commits what nested ones wrote, and a unit of work after a failed one commits.
- `After_a_unit_of_work_ended_before_a_nested_one_the_scope_accepts_no_more_writes` and
  `A_unit_of_work_that_starts_while_another_one_commits_is_refused_and_the_other_one_is_committed` also fail on the first version.
- One of these tests, `A_unit_of_work_that_ends_before_a_nested_one_is_a_design_error_and_commits_nothing`, failed once under load. It started
  the nested unit of work next to the outer one, which could already be committing. The test now starts it inside. After that, 18 runs of
  the suite in three checkouts at the same time passed.
- `AddTransactionsTests` is new too, because mutation tests showed that nothing covered the registration of an application. I did not repeat
  the mutation tests after the last change of this proposal.
- All suites of the toolkits pass, and so do the 170 specs of the example application against the changed packages. No code in the example
  application or the BDD toolkit catches an error inside a unit of work, so nothing there changes.

## Your decision

Case 3 changes what the README promises for a nested call that fails and is caught. The proposal is the safe reading: nothing is saved. If you
have a use case that must go on after a nested failure, the nested call needs a savepoint of its own, which is more code. I would not add it
before such a use case exists.
