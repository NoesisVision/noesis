using Dapper;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class RowChangesParametersTests(Postgres postgres)
{
    private static readonly Row[] Rows =
    [
        new(Guid.NewGuid(), "first", 1.25m, new DateTime(2026, 12, 12, 10, 0, 0, DateTimeKind.Utc), 7, true),
        new(Guid.NewGuid(), null, 0m, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), null, false),
    ];

    [Fact]
    public void Every_public_property_with_a_setter_is_one_array_named_prefix_and_property()
    {
        var parameters = new DynamicParameters().WithColumns("Rows", Rows);

        Assert.Equal(
            ["RowsId", "RowsText", "RowsAmount", "RowsAt", "RowsCount", "RowsFlag"],
            parameters.ParameterNames);
        Assert.Equal(Rows.Select(row => row.Text), parameters.Get<string?[]>("RowsText"));
        Assert.Equal(Rows.Select(row => row.Count), parameters.Get<int?[]>("RowsCount"));
    }

    [Fact]
    public void Changes_add_arrays_for_added_changed_and_removed_rows()
    {
        var parameters = new DynamicParameters().WithChanges("Rows", new CollectionChanges<Row>([Rows[0]], [], [Rows[1]]));

        Assert.Equal([Rows[0].Id], parameters.Get<Guid[]>("AddedRowsId"));
        Assert.Empty(parameters.Get<Guid[]>("ChangedRowsId"));
        Assert.Equal([Rows[1].Id], parameters.Get<Guid[]>("RemovedRowsId"));
        Assert.Equal(18, parameters.ParameterNames.Count());
    }

    [Fact]
    public async Task Unnest_turns_the_arrays_back_into_the_same_rows_nulls_included()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var back = await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            return await transaction.QueryAsync<Row>(
                """
                select row.id, row.text, row.amount, row.at, row.count, row.flag
                from unnest(@RowsId, @RowsText, @RowsAmount, @RowsAt, @RowsCount, @RowsFlag) as row (id, text, amount, at, count, flag)
                """,
                new DynamicParameters().WithColumns("Rows", Rows),
                CancellationToken.None);
        });

        Assert.Equal(Rows, back);
    }

    [Fact]
    public async Task Empty_arrays_are_valid_and_give_no_rows()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var count = await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            return await transaction.ExecuteScalarAsync<long>(
                "select count(*) from unnest(@RowsId, @RowsText) as row (id, text)",
                new DynamicParameters().WithColumns("Rows", Array.Empty<Row>()),
                CancellationToken.None);
        });

        Assert.Equal(0, count);
    }

    public sealed record Row(Guid Id, string? Text, decimal Amount, DateTime At, int? Count, bool Flag)
    {
        public Uri Address => new($"https://example.com/{Id}");
    }
}
