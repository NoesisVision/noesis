using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class IdentifierTests(Postgres postgres) : SqlTests(postgres)
{
    [Fact]
    public async Task Every_keyword_of_PostgreSQL_can_be_a_name()
    {
        var keywords = await Rows<string>(Select(Raw<string>($"word")).From(
            RawRows<string>($"(select word from pg_get_keywords())").As("keywords", Word => new { Word })));
        var selects = keywords.Select(keyword => (Statement)Select(new Orders().As(keyword).Id).From(new Orders().As(keyword)).Limit(1)).ToArray();

        Assert.True(keywords.Count > 400);
        await RolledBack(transaction => transaction.Run(Batch(selects[0], selects[1..])));
    }

    [Fact]
    public async Task Named_columns_can_be_called_as_keywords()
    {
        var rows = Select(new { Order = o.Id, User = o.ClientId, Zażółć = o.Status }).From(o).As("Rows of \"orders\"");

        Assert.Equal([(13, 2, "draft")], await Rows<(int, int, string)>(
            Select(new { rows.Columns.Order, rows.Columns.User, rows.Columns.Zażółć }).From(rows).OrderBy(row => row.Order.Desc()).Limit(1)));
    }

    [Fact]
    public async Task Names_keep_their_case() => await RolledBack(async transaction =>
    {
        var mixed = new MixedCase();
        await using (var command = transaction.Connection!.CreateCommand())
        {
            command.CommandText = """create temporary table "MixedCase" ("OrderId" int)""";
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        }

        Assert.Equal([5], await transaction.Rows<int>(InsertInto(mixed, mixed.OrderId).Values(5).Returning(mixed.OrderId)));
        var rows = Select(new { mixed.OrderId }).From(mixed).As("rows");
        Assert.Equal([5], await transaction.Rows<int>(Select(rows.Columns.OrderId).From(rows)));
    });

    [Fact]
    public void A_comparison_with_the_null_of_CSharp_is_refused() => Assert.Throws<DesignError>(() => o.PlacedOn == null!);

    private sealed class MixedCase() : Table<MixedCase>("MixedCase")
    {
        public Column<int> OrderId => Column<int>("OrderId");
    }
}
