using System.Data.Common;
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
/// It tracks the rows of every aggregate it loaded or saved. <see cref="Update"/> compares them with the current
/// rows, so that only the differences are written.
/// </para>
/// <para>
/// A save applies only to the version that was loaded. Otherwise nothing is written and
/// <see cref="ConcurrentChangeException"/> is thrown. After a rollback, load the aggregate again.
/// </para>
/// <para>
/// Load an aggregate once per scope: saving two instances of it throws <see cref="DesignError"/>.
/// </para>
/// </summary>
[Repository]
public abstract class DapperRepository<TAggregate, TId, TRows>(
    TransactionProvider transactionProvider,
    CancellationProvider cancellation)
    where TAggregate : RootEntity<TId>
    where TId : notnull, IEquatable<TId>
    where TRows : class, AggregateRows<TId>
{
    private static string AggregateName => typeof(TAggregate).Name;

    private const int FirstVersion = 1;

    private const int LoadAttempts = 3;

    private readonly ConditionalWeakTable<TAggregate, TRows> _trackedRows = [];

    private readonly Dictionary<TId, int> _savedVersions = [];

    private Action? _stopTracking;

    private string? _loadByIdSql;

    /// <summary>Pass it to every command you run yourself.</summary>
    protected CancellationToken Cancellation => cancellation.Token;

    public async Task Add(TAggregate aggregate)
    {
        var rows = ToRows(aggregate, FirstVersion);
        await Insert(rows);
        TrackSaved(aggregate, rows);
    }

    public async Task Update(TAggregate aggregate)
    {
        var tracked = TrackedRowsOf(aggregate);
        var current = ToRows(aggregate, tracked.Version + 1);

        if (!await UpdateIfVersionMatches(tracked, current))
            throw SaveRefusal(tracked);

        TrackSaved(aggregate, current);
    }

    public async Task Remove(TAggregate aggregate)
    {
        var tracked = TrackedRowsOf(aggregate);

        if (!await DeleteIfVersionMatches(tracked))
            throw SaveRefusal(tracked);

        TrackRemoved(aggregate, tracked);
    }

    /// <summary>The version that was loaded or last saved, e.g. for an ETag.</summary>
    public int VersionOf(TAggregate aggregate) => TrackedRowsOf(aggregate).Version;

    /// <summary>Must have the columns <c>id</c> and <c>version</c>.</summary>
    protected abstract string RootTable { get; }

    /// <summary>One <c>select</c> per table by <c>@Id</c>, root first. It is read once and cached.</summary>
    protected abstract string LoadSql { get; }

    /// <summary>Reads the results of <see cref="LoadSql"/>. Returns <c>null</c> when there is no root row.</summary>
    protected abstract Task<TRows?> ReadRows(SqlMapper.GridReader results);

    protected Task<TAggregate?> LoadById(TId id) =>
        Load(
            _loadByIdSql ??= $"{LoadSql.TrimEnd().TrimEnd(';')};\nselect version from {RootTable} where id = @Id;",
            new { Id = IdParameter(id) },
            ReadRows);

    /// <summary>The value of <c>@Id</c>. Override it for a strongly typed id: <c>id => id.Value</c>.</summary>
    protected virtual object IdParameter(TId id) => id;

    /// <summary>
    /// Loads by any key. <paramref name="sql"/> is one <c>select</c> per table, root first, and then the root's
    /// <c>version</c> again. <paramref name="readRows"/> reads all results except that last one, and returns
    /// <c>null</c> when there is no root row.
    /// <para>
    /// A save by another request between two statements would mix old and new rows. The second version detects it, and
    /// the load is repeated.
    /// </para>
    /// </summary>
    protected async Task<TAggregate?> Load(string sql, object parameters, Func<SqlMapper.GridReader, Task<TRows?>> readRows)
    {
        for (var attempt = 1; ; attempt++)
        {
            var transaction = await Transaction();
            await using var results = await transaction.QueryMultipleAsync(sql, parameters, Cancellation);
            var rows = await readRows(results);
            var versionAfter = await results.ReadSingleOrDefaultAsync<int?>();

            if (rows is null)
                return null;
            if (rows.Version == versionAfter)
                return ToTrackedAggregate(rows);
            if (attempt == LoadAttempts)
                throw new ConcurrentChangeException(AggregateName, rows.Id);
        }
    }

    /// <summary>
    /// Turns rows into an aggregate and tracks it, so that it can be saved. Only for rows read by a single statement;
    /// for more, use <see cref="Load"/>, which makes sure that they are consistent.
    /// </summary>
    protected TAggregate ToTrackedAggregate(TRows rows)
    {
        var aggregate = ToAggregate(rows);
        _trackedRows.AddOrUpdate(aggregate, rows);

        return aggregate;
    }

    protected abstract TAggregate ToAggregate(TRows rows);

    /// <summary>
    /// The root row gets <paramref name="version"/>. An unchanged aggregate must give the same rows that were loaded,
    /// or every save rewrites them.
    /// </summary>
    protected abstract TRows ToRows(TAggregate aggregate, int version);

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

    protected async Task<int> Execute(string sql, object? parameters) =>
        await (await Transaction()).ExecuteAsync(sql, parameters, Cancellation);

    protected async Task<T?> ExecuteScalar<T>(string sql, object? parameters) =>
        await (await Transaction()).ExecuteScalarAsync<T>(sql, parameters, Cancellation);

    protected async Task<T?> QuerySingleOrDefault<T>(string sql, object? parameters) =>
        await (await Transaction()).QuerySingleOrDefaultAsync<T>(sql, parameters, Cancellation);

    private TRows TrackedRowsOf(TAggregate aggregate) =>
        _trackedRows.TryGetValue(aggregate, out var tracked)
            ? tracked
            : throw new DesignError(
                $"{AggregateName} must be loaded or added by this repository before it is saved; after a rollback, load it again.");

    private void TrackSaved(TAggregate aggregate, TRows rows)
    {
        _trackedRows.AddOrUpdate(aggregate, rows);
        _savedVersions[rows.Id] = rows.Version;
    }

    private void TrackRemoved(TAggregate aggregate, TRows rows)
    {
        _trackedRows.Remove(aggregate);
        _savedVersions[rows.Id] = rows.Version + 1;
    }

    // When this scope already wrote a newer version, it saved two instances. Otherwise another request made the change.
    private Exception SaveRefusal(TRows tracked) =>
        _savedVersions.TryGetValue(tracked.Id, out var saved) && tracked.Version < saved
            ? new DesignError(
                $"{AggregateName} '{tracked.Id}' was saved from two instances in this scope. Load it once and pass the instance on.")
            : new ConcurrentChangeException(AggregateName, tracked.Id);

    private void StopTracking()
    {
        _trackedRows.Clear();
        _savedVersions.Clear();
    }

    private async ValueTask<DbTransaction> Transaction()
    {
        var transaction = await transactionProvider.GetCurrent();
        transactionProvider.OnRollback(_stopTracking ??= StopTracking);

        return transaction;
    }
}
