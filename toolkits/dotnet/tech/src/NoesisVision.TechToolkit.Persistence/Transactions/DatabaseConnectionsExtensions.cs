using System.Data;
using System.Data.Common;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
public static class DatabaseConnectionsExtensions
{
    extension(DatabaseConnections connections)
    {
        /// <summary>
        /// Runs <paramref name="work"/> in a transaction of its own, independent of the scope's. Commits when it
        /// completes, rolls back when it throws. Throws <see cref="CommitOutcomeUnknownException"/> when the connection
        /// breaks during the commit.
        /// </summary>
        public async Task<TResult> InTransaction<TResult>(
            Func<DbTransaction, Task<TResult>> work,
            IsolationLevel isolationLevel = IsolationLevel.ReadCommitted)
        {
            await using var connection = await connections.Open();
            await using var transaction = await connection.BeginTransactionAsync(isolationLevel);
            var result = await work(transaction);
            await transaction.CommitOrReportUnknownOutcome();
            return result;
        }

        public Task InTransaction(
            Func<DbTransaction, Task> work,
            IsolationLevel isolationLevel = IsolationLevel.ReadCommitted) =>
            connections.InTransaction(
                async transaction => { await work(transaction); return true; },
                isolationLevel);
    }
}
