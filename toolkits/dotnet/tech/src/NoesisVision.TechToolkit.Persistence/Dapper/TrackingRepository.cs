using System.Runtime.CompilerServices;
using Dapper;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>
/// Base repository of one aggregate type, with optimistic locking.
/// <para>
/// It tracks the rows of every aggregate it loaded or saved. <see cref="Save"/> inserts an aggregate it does not track,
/// and for one it tracks, compares the tracked rows with the current ones and writes only the differences.
/// </para>
/// <para>
/// A save applies only to the version that was loaded. Otherwise nothing is written and
/// <see cref="ConcurrentChangeException"/> is thrown. After a rollback, load the aggregate again.
/// </para>
/// <para>
/// For a root with state changes, use <see cref="StateChangeRepository{TAggregate,TId,TStateChange,TRows}"/>.
/// </para>
/// <para>
/// Load an aggregate once per scope: saving two instances of it throws <see cref="DesignError"/>.
/// </para>
/// <para>
/// Rows that break a rule of the aggregate throw <see cref="CorruptedDataError"/> with its id.
/// </para>
/// </summary>
[Repository]
public abstract class TrackingRepository<TAggregate, TId, TRows>(TransactionProvider transactionProvider, CancellationProvider cancellation)
    where TAggregate : Entity<TId>
    where TId : notnull, IEquatable<TId>
    where TRows : class, AggregateRows<TId>
{
    private static string AggregateName => typeof(TAggregate).Name;

    private const int FirstVersion = 1;

    private const int LoadAttempts = 3;

    private readonly TransactionProvider _transactionProvider = transactionProvider;

    private readonly CancellationProvider _cancellation = cancellation;

    // Null for an aggregate that was loaded or saved before, but is no longer tracked: saving it must not insert it.
    // Loads of one scope may run at the same time, and this table is thread-safe.
    private readonly ConditionalWeakTable<TAggregate, Tracked?> _known = [];

    private readonly Dictionary<TId, int> _savedVersions = [];

    private Action? _stopTracking;

    private string? _loadByIdSql;

    private object? _currentTransaction;

    /// <summary>Pass it to every command you run yourself.</summary>
    protected CancellationToken Cancellation => _cancellation.Token;

    /// <summary>Inserts an aggregate that this repository has not loaded, and updates one that it has.</summary>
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

        var current = ToRows(aggregate, tracked.Rows.Version + 1);
        if (!await UpdateIfVersionMatches(tracked.Rows, current))
            throw SaveRefusal(tracked.Rows);

        TrackSaved(aggregate, current, tracked.InsertedIn);
    }

    /// <summary>
    /// Deletes an aggregate that this repository loaded or saved, if its stored version is still the same. Otherwise
    /// deletes nothing and throws <see cref="ConcurrentChangeException"/>. A removed aggregate cannot be saved again.
    /// </summary>
    public async Task Remove(TAggregate aggregate)
    {
        StopTrackingOnRollback();
        var tracked = TrackedRowsOf(aggregate);

        if (!await DeleteIfVersionMatches(tracked))
            throw SaveRefusal(tracked);

        TrackRemoved(aggregate, tracked);
    }

    /// <summary>Returns the version that was loaded or last saved, e.g. for an ETag.</summary>
    public int VersionOf(TAggregate aggregate) => TrackedRowsOf(aggregate).Version;

    /// <summary>Must have the columns <c>id</c> and <c>version</c>.</summary>
    protected abstract string RootTable { get; }

    /// <summary>One <c>select</c> per table by <c>@Id</c>, root first. It is read once and cached.</summary>
    protected abstract string LoadSql { get; }

    /// <summary>Reads the results of <see cref="LoadSql"/>. Returns <c>null</c> when there is no root row.</summary>
    protected abstract Task<TRows?> ReadRows(SqlMapper.GridReader results);

    /// <summary>
    /// Loads the aggregate with <see cref="LoadSql"/> and tracks it. Returns <c>null</c> when there is no root row.
    /// </summary>
    protected Task<TAggregate?> LoadById(TId id) =>
        Load(
            _loadByIdSql ??= $"{LoadSql.TrimEnd().TrimEnd(';')};\nselect version from {RootTable} where id = @Id;",
            new { Id = IdParameter(id) },
            ReadRows);

    /// <summary>Converts the id to the value of <c>@Id</c>. Override it for a strongly typed id: <c>id => id.Value</c>.</summary>
    protected virtual object IdParameter(TId id) => id;

    /// <summary>
    /// Loads by any key. <paramref name="sql"/> is one <c>select</c> per table, root first, and then the root's
    /// <c>version</c> again. <paramref name="readRows"/> reads all results except that last one, and returns
    /// <c>null</c> when there is no root row.
    /// <para>
    /// A save by another request between two statements would mix old and new rows. The second version detects it, and
    /// the load is repeated.
    /// </para>
    /// <para>
    /// At the isolation level <c>ReadCommitted</c>, a load before the first write does not begin the transaction. To lock
    /// the rows with <c>for update</c>, call <see cref="TransactionProvider.GetCurrent"/> first.
    /// </para>
    /// </summary>
    protected async Task<TAggregate?> Load(string sql, object parameters, Func<SqlMapper.GridReader, Task<TRows?>> readRows)
    {
        // Here and not only in ToTrackedAggregate, where loads that run at the same time would ask on several threads.
        StopTrackingOnRollback();
        for (var attempt = 1; ; attempt++)
        {
            var (rows, versionAfter) = await _transactionProvider.Read(async (connection, transaction) =>
            {
                await using var results = await connection.QueryMultipleAsync(
                    new CommandDefinition(sql, parameters, transaction, cancellationToken: Cancellation));
                return (await readRows(results), await results.ReadSingleOrDefaultAsync<int?>());
            });

            if (rows is null)
                return null;
            if (rows.Version == versionAfter)
                return ToTrackedAggregate(rows);
            if (attempt == LoadAttempts)
                throw new ConcurrentChangeException(AggregateName, IdParameter(rows.Id));
        }
    }

    /// <summary>
    /// Turns rows into an aggregate and tracks it, so that it can be saved. Only for rows read by a single statement;
    /// for more, use <see cref="Load"/>, which makes sure that they are consistent.
    /// </summary>
    protected TAggregate ToTrackedAggregate(TRows rows)
    {
        StopTrackingOnRollback();
        var aggregate = ReadData.Of(AggregateName, IdParameter(rows.Id), () => ToAggregate(rows));
        Track(aggregate, rows, insertedIn: null);

        return aggregate;
    }

    /// <summary>
    /// Restores the aggregate from its rows. Rows that break a rule of the domain throw <see cref="CorruptedDataError"/>.
    /// </summary>
    protected abstract TAggregate ToAggregate(TRows rows);

    /// <summary>
    /// Maps the aggregate to its rows, with <paramref name="version"/> in the root row. It is 1 for a new aggregate.
    /// For an unchanged aggregate, return rows equal to the loaded ones, or every save rewrites them.
    /// </summary>
    protected abstract TRows ToRows(TAggregate aggregate, int version);

    /// <summary>Inserts all rows of a new aggregate: the root row with its version, and the child rows.</summary>
    protected abstract Task Insert(TRows rows);

    /// <summary>
    /// Writes the differences and returns <c>true</c> if the root row in the database still has the version of
    /// <paramref name="tracked"/>. Otherwise writes nothing and returns <c>false</c>.
    /// <para>
    /// Check the version in the root update, <c>where id = @Id and version = @Version - 1</c>, and write child rows
    /// only when it updated the root.
    /// </para>
    /// </summary>
    protected abstract Task<bool> UpdateIfVersionMatches(TRows tracked, TRows current);

    /// <summary>
    /// Deletes the rows and returns <c>true</c> if the root row still has this version:
    /// <c>where id = @Id and version = @Version</c>. Override it to support <see cref="Remove"/>.
    /// </summary>
    protected virtual Task<bool> DeleteIfVersionMatches(TRows tracked) =>
        throw new NotSupportedException($"{AggregateName} cannot be removed.");

    /// <summary>Runs the SQL in the current transaction and returns the number of affected rows.</summary>
    protected async Task<int> Execute(string sql, object? parameters) =>
        await (await _transactionProvider.GetCurrent()).ExecuteAsync(sql, parameters, Cancellation);

    /// <summary>Runs the SQL in the current transaction and returns the first column of the first row.</summary>
    protected async Task<T?> ExecuteScalar<T>(string sql, object? parameters) =>
        await (await _transactionProvider.GetCurrent()).ExecuteScalarAsync<T>(sql, parameters, Cancellation);

    /// <summary>
    /// Runs the SQL in the current transaction and returns its only row, or the default value when there is none. More
    /// than one row is an error.
    /// </summary>
    protected async Task<T?> QuerySingleOrDefault<T>(string sql, object? parameters) =>
        await (await _transactionProvider.GetCurrent()).QuerySingleOrDefaultAsync<T>(sql, parameters, Cancellation);

    /// <summary>Whether the aggregate has anything to write. A new one is not tracked.</summary>
    private protected virtual bool HasChanges(TAggregate aggregate, Tracked? tracked) => true;

    /// <summary>The number of state changes the aggregate has now.</summary>
    private protected virtual int StateChangesOf(TAggregate aggregate) => 0;

    private TRows TrackedRowsOf(TAggregate aggregate) =>
        _known.TryGetValue(aggregate, out var tracked) && tracked is not null
            ? tracked.Rows
            : throw new DesignError(
                $"{AggregateName} must be loaded or saved by this repository; after a rollback, load it again.");

    private void Track(TAggregate aggregate, TRows rows, object? insertedIn) =>
        _known.AddOrUpdate(aggregate, new Tracked(rows, insertedIn, StateChangesOf(aggregate)));

    private void TrackSaved(TAggregate aggregate, TRows rows, object? insertedIn)
    {
        Track(aggregate, rows, insertedIn);
        _savedVersions[rows.Id] = rows.Version;
    }

    private void TrackRemoved(TAggregate aggregate, TRows rows)
    {
        _known.AddOrUpdate(aggregate, null);
        _savedVersions[rows.Id] = rows.Version + 1;
    }

    // When this scope already wrote a newer version, it saved two instances. Otherwise another request made the change.
    private Exception SaveRefusal(TRows tracked) =>
        _savedVersions.TryGetValue(tracked.Id, out var saved) && tracked.Version < saved
            ? new DesignError(
                $"{AggregateName} '{IdParameter(tracked.Id)}' was saved from two instances in this scope. Load it once and pass the instance on.")
            : new ConcurrentChangeException(AggregateName, IdParameter(tracked.Id));

    // An aggregate inserted by the rolled back transaction is new again, and its next save inserts it. Any other one
    // has rows from a committed transaction, so its next save must not insert it.
    private void StopTracking()
    {
        foreach (var (aggregate, tracked) in _known.ToList())
        {
            if (tracked is { InsertedIn: { } insertedIn } && insertedIn == _currentTransaction)
                _known.Remove(aggregate);
            else
                _known.AddOrUpdate(aggregate, null);
        }

        _savedVersions.Clear();
    }

    private void StopTrackingOnRollback()
    {
        if (_transactionProvider.OnRollback(_stopTracking ??= StopTracking))
            _currentTransaction = new object();
    }

    private protected sealed record Tracked(TRows Rows, object? InsertedIn, int StateChanges);
}
