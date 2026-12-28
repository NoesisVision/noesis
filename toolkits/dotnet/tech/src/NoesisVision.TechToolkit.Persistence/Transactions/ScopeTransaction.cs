using System.Data;
using System.Data.Common;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>One instance per scope, so everything in the scope shares the transaction. Not thread-safe.</summary>
[TechnicalService]
internal sealed class ScopeTransaction(
    DbDataSource dataSource,
    IOptions<UnitOfWorkOptions> options,
    ILogger logger,
    CancellationProvider cancellation)
    : TransactionProvider, UnitOfWork, IAsyncDisposable
{
    private DbConnection? _connection;
    private DbTransaction? _transaction;
    private List<Action>? _onRollback;
    private bool _executing;

    public async ValueTask<DbTransaction> GetCurrent()
    {
        if (_transaction is not null)
            return _transaction;

        _connection ??= await dataSource.OpenConnectionAsync(cancellation.Token);
        return _transaction = await _connection.BeginTransactionAsync(options.Value.IsolationLevel, cancellation.Token);
    }

    public async Task<TResult> Read<TResult>(Func<DbConnection, DbTransaction?, Task<TResult>> read)
    {
        if (_transaction is null && options.Value.IsolationLevel is IsolationLevel.ReadCommitted)
        {
            await using var connection = await dataSource.OpenConnectionAsync(cancellation.Token);
            return await read(connection, null);
        }

        var transaction = await GetCurrent();
        return await read(transaction.Connection!, transaction);
    }

    public bool OnRollback(Action rolledBack)
    {
        _onRollback ??= [];
        if (_onRollback.Contains(rolledBack))
            return false;

        _onRollback.Add(rolledBack);
        return true;
    }

    public async Task<TResult> Execute<TResult>(Func<Task<TResult>> work)
    {
        if (_executing)
            return await work();

        _executing = true;
        try
        {
            var result = await work();
            if (_transaction is not null)
                await _transaction.CommitOrReportUnknownOutcome();

            _onRollback = null;
            return result;
        }
        finally
        {
            _executing = false;
            await Release();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_transaction is not null)
        {
            logger.LogWarning(
                "The scope's transaction was used outside of a unit of work and has been rolled back. " +
                "Write inside UnitOfWork.Execute, or read through a one-off connection.");
        }

        await Release();
    }

    /// <summary>Disposing a transaction that was not committed rolls it back. The next use starts a new one.</summary>
    private async ValueTask Release()
    {
        var (connection, transaction, onRollback) = (_connection, _transaction, _onRollback);
        (_connection, _transaction, _onRollback) = (null, null, null);

        if (transaction is not null)
            await transaction.DisposeAsync();

        if (connection is not null)
            await connection.DisposeAsync();

        foreach (var rolledBack in onRollback ?? [])
            rolledBack();
    }
}
