using Npgsql;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[TechnicalService]
internal static class PersistenceRetryRule
{
    public static Retry For(Exception exception) => exception switch
    {
        ConcurrentChangeException => Retry.Later,
        CommitOutcomeUnknownException => Retry.OnlyIfIdempotent,
        NpgsqlException { IsTransient: true } => Retry.Later,
        PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } => Retry.Never,
        PostgresException refused when IsAboutTheStatement(refused.SqlState) => Retry.Never,
        _ => Retry.Unknown
    };

    // Classes 22 and 42 of SQLSTATE: a value that the statement cannot use, wrong SQL, a missing table or right.
    private static bool IsAboutTheStatement(string sqlState) =>
        sqlState.StartsWith("22", StringComparison.Ordinal) || sqlState.StartsWith("42", StringComparison.Ordinal);
}
