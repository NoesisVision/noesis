using System.Data.Common;
using Dapper;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public abstract class SqlTests(Postgres postgres)
{
    protected static readonly Clients c = new Clients().As("c");

    protected static readonly Orders o = new Orders().As("o");

    protected static readonly OrderItems i = new OrderItems().As("i");

    protected static readonly Stock s = new Stock().As("s");

    protected virtual ValueTask<NpgsqlConnection> Open() => postgres.Open();

    protected async Task<IReadOnlyList<T>> Rows<T>(Statement statement, object? parameters = null)
    {
        await using var connection = await Open();

        return [.. await connection.QueryAsync<T>(new CommandDefinition(statement, parameters, cancellationToken: TestContext.Current.CancellationToken))];
    }

    protected async Task<T> Value<T>(SqlExpression<T> expression)
    {
        await using var connection = await Open();
        await using var command = connection.CreateCommand();
        command.CommandText = Select(expression);
        await using var reader = await command.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        Assert.True(await reader.ReadAsync(TestContext.Current.CancellationToken));

        return await reader.GetFieldValueAsync<T>(0, TestContext.Current.CancellationToken);
    }

    protected Task<string> Json(SqlExpression<Jsonb> expression) => Value(expression.Cast<string>());

    protected Task<IReadOnlyList<int>> OrdersWhere(SqlExpression<bool> condition, object? parameters = null) =>
        Rows<int>(Select(o.Id).From(o).Where(condition).OrderBy(o.Id), parameters);

    protected Task<IReadOnlyList<int>> ClientsWhere(SqlExpression<bool> condition, object? parameters = null) =>
        Rows<int>(Select(c.Id).From(c).Where(condition).OrderBy(c.Id), parameters);

    protected async Task RolledBack(Func<DbTransaction, Task> work)
    {
        await using var connection = await Open();
        await using var transaction = await connection.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await work(transaction);
    }
}
