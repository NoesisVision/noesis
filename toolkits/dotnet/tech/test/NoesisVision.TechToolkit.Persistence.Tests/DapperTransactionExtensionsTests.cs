using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class DapperTransactionExtensionsTests(Postgres postgres)
{
    [Fact]
    public async Task A_command_runs_inside_the_transaction()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var seenInside = await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            await transaction.ExecuteAsync("insert into customers values (@id, 'Customer', null, 1)", new { id }, CancellationToken.None);
            var outside = await postgres.Scalar<int>("select count(*)::int from customers where id = @id", new { id });
            var inside = await transaction.ExecuteScalarAsync<int>("select count(*)::int from customers where id = @id", new { id }, CancellationToken.None);

            return (outside, inside);
        });

        Assert.Equal((0, 1), seenInside);
    }

    [Fact]
    public async Task A_command_passes_the_token()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        using var cancellation = new CancellationTokenSource(TimeSpan.FromMilliseconds(200));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            await transaction.ExecuteAsync("select pg_sleep(30)", null, cancellation.Token);
        }));
    }

    [Fact]
    public async Task A_committed_transaction_refuses_commands()
    {
        await using var connection = await postgres.Open();
        await using var transaction = await connection.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        // Npgsql itself throws here. For providers that return null, the extension throws the same exception.
        await Assert.ThrowsAsync<InvalidOperationException>(() => transaction.ExecuteAsync("select 1", null, CancellationToken.None));
    }
}
