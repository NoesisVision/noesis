using System.Data.Common;
using Npgsql;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
internal static class Commits
{
    extension(DbTransaction transaction)
    {
        public async Task CommitOrReportUnknownOutcome()
        {
            try
            {
                await transaction.CommitAsync();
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
