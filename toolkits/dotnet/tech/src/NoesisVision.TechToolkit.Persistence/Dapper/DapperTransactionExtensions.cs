using System.Data.Common;
using Dapper;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>
/// Runs Dapper commands on the transaction's connection. The token is required, so that every command can be cancelled.
/// </summary>
[TechnicalService]
public static class DapperTransactionExtensions
{
    extension(DbTransaction transaction)
    {
        public Task<int> ExecuteAsync(string sql, object? parameters, CancellationToken cancellation) =>
            ConnectionOf(transaction).ExecuteAsync(Command(transaction, sql, parameters, cancellation));

        public Task<T?> ExecuteScalarAsync<T>(string sql, object? parameters, CancellationToken cancellation) =>
            ConnectionOf(transaction).ExecuteScalarAsync<T>(Command(transaction, sql, parameters, cancellation));

        public Task<IEnumerable<T>> QueryAsync<T>(string sql, object? parameters, CancellationToken cancellation) =>
            ConnectionOf(transaction).QueryAsync<T>(Command(transaction, sql, parameters, cancellation));

        public Task<T?> QuerySingleOrDefaultAsync<T>(string sql, object? parameters, CancellationToken cancellation) =>
            ConnectionOf(transaction).QuerySingleOrDefaultAsync<T>(Command(transaction, sql, parameters, cancellation));

        public Task<SqlMapper.GridReader> QueryMultipleAsync(string sql, object? parameters, CancellationToken cancellation) =>
            ConnectionOf(transaction).QueryMultipleAsync(Command(transaction, sql, parameters, cancellation));
    }

    private static CommandDefinition Command(DbTransaction transaction, string sql, object? parameters, CancellationToken cancellation) =>
        new(sql, parameters, transaction, cancellationToken: cancellation);


    private static DbConnection ConnectionOf(DbTransaction transaction) =>
        transaction.Connection ?? throw new InvalidOperationException("The transaction has already been committed or rolled back.");
}
