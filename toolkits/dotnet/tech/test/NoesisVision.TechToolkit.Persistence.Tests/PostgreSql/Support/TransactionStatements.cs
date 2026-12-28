using System.Data.Common;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public static class TransactionStatements
{
    extension(DbTransaction transaction)
    {
        public Task<int> Run(Statement statement, object? parameters = null) =>
            transaction.ExecuteAsync(statement, parameters, TestContext.Current.CancellationToken);

        public async Task<IReadOnlyList<T>> Rows<T>(Statement statement, object? parameters = null) =>
            [.. await transaction.QueryAsync<T>(statement, parameters, TestContext.Current.CancellationToken)];
    }
}
