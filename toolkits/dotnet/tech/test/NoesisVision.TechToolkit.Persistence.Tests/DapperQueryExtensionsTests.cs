using System.Data.Common;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class DapperQueryExtensionsTests(Postgres postgres)
{
    [Fact]
    public async Task Rows_a_single_row_and_a_value_are_read()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var connections = scope.Get<DatabaseConnections>();

        Assert.Equal([1, 2, 3], await connections.Query<int>("select generate_series(1, @Last)", new { Last = 3 }));
        Assert.Equal("paper", await connections.QuerySingleOrDefault<string>("select 'paper'"));
        Assert.Null(await connections.QuerySingleOrDefault<string>("select 'paper' where false"));
        Assert.Equal(7, await connections.ExecuteScalar<int>("select @Value", new { Value = 7 }));
    }

    [Fact]
    public async Task Several_results_are_read_from_one_command()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var (title, lines) = await scope.Get<DatabaseConnections>().QueryMultiple(
            "select 'order'; select generate_series(1, 2);",
            null,
            async results => (await results.ReadSingleAsync<string>(), (await results.ReadAsync<int>()).ToArray()));

        Assert.Equal("order", title);
        Assert.Equal([1, 2], lines);
    }

    [Fact]
    public async Task Each_query_returns_its_connection_to_the_pool_also_when_it_fails()
    {
        var name = $"queries-{Guid.NewGuid():N}";
        await using var dataSource = postgres.NewDataSource(name);
        await using var services = new ServiceCollection().AddSingleton<DbDataSource>(dataSource).AddUnitOfWork().BuildServiceProvider();
        await using var scope = services.CreateAsyncScope();
        var connections = scope.Get<DatabaseConnections>();

        await connections.Query<int>("select 1");
        await Assert.ThrowsAnyAsync<DbException>(() => connections.Query<int>("select 1 / 0"));
        await connections.QuerySingleOrDefault<int>("select 1");
        await connections.QueryMultiple("select 1", null, results => results.ReadSingleAsync<int>());

        Assert.Equal(1, await postgres.Scalar<int>("select count(*)::int from pg_stat_activity where application_name = @name", new { name }));
    }

    [Fact]
    public async Task The_token_of_the_scope_cancels_a_running_query()
    {
        using var aborted = new CancellationTokenSource();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        scope.Get<ScopeCancellation>().CancelWhen(aborted.Token);

        var query = scope.Get<DatabaseConnections>().Query<int>("select 1 from pg_sleep(30)");
        aborted.CancelAfter(TimeSpan.FromMilliseconds(200));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => query);
    }

    [Fact]
    public async Task A_query_does_not_see_what_the_running_unit_of_work_has_written()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        const string count = "select count(*)::int from customers where id = @id";

        var during = await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            await transaction.ExecuteAsync("insert into customers values (@id, 'Customer', null, 1)", new { id }, CancellationToken.None);
            return await scope.Get<DatabaseConnections>().ExecuteScalar<int>(count, new { id });
        });
        var after = await scope.Get<DatabaseConnections>().ExecuteScalar<int>(count, new { id });

        Assert.Equal((0, 1), (during, after));
    }
}
