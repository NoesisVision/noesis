using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class AddTransactionsTests(Postgres postgres)
{
    [Fact]
    public async Task An_application_gets_a_unit_of_work_on_the_configured_database()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Configuration.AddInMemoryCollection([new("ConnectionStrings:Database", postgres.ConnectionString)]);
        builder.AddTransactions("ShopDB", dataSource => dataSource.MapNodaTime());
        await using var app = builder.Build();
        await using var scope = app.Services.CreateAsyncScope();

        var today = await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            return (await transaction.QueryAsync<LocalDate>("select date '2026-12-29'", null, TestContext.Current.CancellationToken)).Single();
        });

        Assert.Equal(new LocalDate(2026, 12, 29), today);
        Assert.Equal(Transactions.DI.DefaultMaxPoolSize,
            new NpgsqlConnectionStringBuilder(app.Services.GetRequiredService<NpgsqlDataSource>().ConnectionString).MaxPoolSize);
    }
}
