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
    private OuterUnitOfWork? _outer;

    public async ValueTask<DbTransaction> GetCurrent()
    {
        _outer?.RefuseWhenEnded();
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
}
