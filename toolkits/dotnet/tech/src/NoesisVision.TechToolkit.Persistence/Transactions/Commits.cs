using System.Data.Common;
using Npgsql;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
internal static class Commits
{
    extension(DbTransaction transaction)
    {
        // PostgreSQL answers the commit of a failed transaction with a rollback, and Npgsql does not report it. The
        // savepoint fails in such a transaction, and also when there is no transaction any more.
        public async Task CommitOrReportUnknownOutcome()
        {
            try
            {
                await using var command = transaction.Connection!.CreateCommand();
                command.CommandText = "savepoint before_commit; commit";
                await command.ExecuteNonQueryAsync();
            }
            catch (Exception exception) when (LeavesTheOutcomeUnknown(exception))
            {
                throw new CommitOutcomeUnknownException(exception);
            }
        }
    }

    internal static bool LeavesTheOutcomeUnknown(Exception exception) => exception switch
    {
        PostgresException { SqlState: PostgresErrorCodes.TransactionResolutionUnknown } => true,
        PostgresException => false,
        NpgsqlException => true,
        _ => false
    };
}
