using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ConditionTests(Postgres postgres) : SqlTests(postgres)
{
    [Fact]
    public async Task Values_are_compared()
    {
        Assert.Equal([11], await OrdersWhere(o.Id == 11));
        Assert.Equal([10, 12, 13], await OrdersWhere(o.Id != 11));
        Assert.Equal([10], await OrdersWhere(o.Id < 11));
        Assert.Equal([10, 11], await OrdersWhere(o.Id <= 11));
        Assert.Equal([12, 13], await OrdersWhere(o.Id > 11));
        Assert.Equal([11, 12, 13], await OrdersWhere(o.Id >= 11));
        Assert.Equal([11, 12, 13], await OrdersWhere(11 <= o.Id));
    }

    [Fact]
    public async Task Conditions_bind_as_in_SQL_and_as_in_CSharp()
    {
        Assert.Equal([10, 11, 13], await OrdersWhere(o.Status == "placed" || o.Status == "draft" && o.Id == 13));
        Assert.Equal([13], await OrdersWhere((o.Status == "placed" || o.Status == "draft") && o.Id == 13));
        Assert.Equal([12, 13], await OrdersWhere(!(o.Status == "placed")));
        Assert.Equal([13], await OrdersWhere(!(o.Status == "placed" || o.Status == "paid")));
        Assert.Equal([1], await ClientsWhere(c.IsVip && c.Id < 3));
        Assert.Equal([2, 3], await ClientsWhere(!c.IsVip));
        Assert.Equal([2], await ClientsWhere(!!!c.IsVip && c.Id == 2));
        Assert.Equal([1, 2, 3], await ClientsWhere(true));
        Assert.Equal([1], await ClientsWhere(c.Id == 1 == c.IsVip && c.IsVip));
        Assert.Equal([1, 2, 3], await ClientsWhere(c.Email.IsNull() != c.Email.IsNotNull()));
    }

    [Fact]
    public async Task Nulls_are_found()
    {
        Assert.Equal([13], await OrdersWhere(o.Total.IsNull()));
        Assert.Equal([10, 11, 12], await OrdersWhere(o.Total.IsNotNull()));
        Assert.Equal([10, 12, 13], await OrdersWhere(o.Total.IsDistinctFrom(250.50m)));
        Assert.Equal([13], await OrdersWhere(o.Total.IsNotDistinctFrom(Null)));
        Assert.Equal([1, 3], await ClientsWhere((c.Email.IsNull() || c.IsVip).IsDistinctFrom(c.Id == 2) == (c.Id == 2) || c.Id != 2 && c.Id > 0));
    }

    [Fact]
    public async Task Truth_is_checked_with_nulls()
    {
        var cheap = o.Total < 100;

        Assert.Equal([12], await OrdersWhere(cheap.IsTrue()));
        Assert.Equal([10, 11, 13], await OrdersWhere(cheap.IsNotTrue()));
        Assert.Equal([10, 11], await OrdersWhere(cheap.IsFalse()));
        Assert.Equal([12, 13], await OrdersWhere(cheap.IsNotFalse()));
    }

    [Fact]
    public async Task Values_are_looked_up_in_a_list()
    {
        Assert.Equal([10, 13], await OrdersWhere(o.Id.In(10, 13)));
        Assert.Equal([11, 12], await OrdersWhere(o.Id.NotIn(10, 13)));
        Assert.Equal([10, 12], await OrdersWhere(o.Total.In(100, 75.25m)));
        Assert.Equal([10, 13], await OrdersWhere(o.Id == Any(Param<int[]>("Ids")), new { Ids = new[] { 10, 13 } }));
        Assert.Equal([11, 12], await OrdersWhere(o.Id != All(Param<int[]>("Ids")), new { Ids = new[] { 10, 13 } }));
    }

    [Fact]
    public async Task Values_are_looked_up_in_a_query()
    {
        var ordered = Select(i.OrderId).From(i).Where(i.Sku == "paper");

        Assert.Equal([10, 11], await OrdersWhere(o.Id.In(ordered)));
        Assert.Equal([12, 13], await OrdersWhere(o.Id.NotIn(ordered)));
        Assert.Equal([10, 11], await OrdersWhere(o.Id == Any(ordered)));
        Assert.Equal([12, 13], await OrdersWhere(o.Id > All(ordered)));
        Assert.Equal([10], await OrdersWhere(Row(o.Id, o.Total).In(Select(i.OrderId, i.Price * 10).From(i))));
        Assert.Equal([12, 13], await OrdersWhere(!Exists(ordered.GroupBy(i.OrderId).Having(i.OrderId == o.Id))));
        Assert.Equal([10, 11, 12], await OrdersWhere(Exists(Select(1).From(i).Where(i.OrderId == o.Id))));
        Assert.Equal([11], await OrdersWhere(o.Total == Select(Max(new Orders().Total)).From(new Orders())));
        Assert.Equal([11], await Rows<int>(Select(Scalar(Select(Max(i.OrderId)).From(i).Where(i.Sku == "paper")))));
    }

    [Fact]
    public async Task Values_are_looked_up_in_a_range()
    {
        Assert.Equal([10, 12], await OrdersWhere(o.Total.Between(75, 100)));
        Assert.Equal([11], await OrdersWhere(o.Total.NotBetween(75, 100)));
        Assert.Equal([10], await OrdersWhere(o.PlacedOn.Between(
            new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), Param<DateTime>("Until")), new { Until = new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc) }));
        Assert.Equal([1, 2], await ClientsWhere((c.Id < 3).Between(true, true)));
        Assert.Equal([12], await OrdersWhere((o.Total - 100).Between(-30, -10)));
    }

    [Fact]
    public async Task Bounds_of_a_range_can_be_any_expression()
    {
        var noon = Literal(new DateTime(2026, 2, 10, 12, 0, 0));

        Assert.Equal([12], await OrdersWhere(o.PlacedOn.Between(noon.AtTimeZone("UTC"), noon.AtTimeZone("UTC") + Interval("7 days"))));
        Assert.Equal([12], await OrdersWhere(o.PlacedOn.Between(noon.AtTimeZone("UTC") + Interval("1 day"), Now())));
        Assert.Equal([10, 11], await OrdersWhere(o.PlacedOn.NotBetween(noon.AtTimeZone("UTC"), noon.AtTimeZone("UTC") + Interval("7 days"))));
        Assert.Equal([2, 3], await ClientsWhere(c.Name.Between(Literal("B").Collate("C"), Literal("D").Collate("C"))));
        Assert.Equal([1, 2], await ClientsWhere((c.Id < 3).Between(c.Id.IsNotNull(), c.Id.IsNotNull() && c.Name.IsNotNull())));
    }

    [Fact]
    public async Task Rows_are_compared()
    {
        Assert.Equal([11], await OrdersWhere(Row(o.ClientId, o.Version) == Row(1, 3)));
        Assert.Equal([10, 12, 13], await OrdersWhere(Row(o.ClientId, o.Version) != Row(1, 3)));
        Assert.Equal([12, 13], await OrdersWhere(Row(o.ClientId, o.Version) > Row(1, 3)));
        Assert.Equal([11, 13], await OrdersWhere(Row(o.ClientId, o.Version).In(Row(1, 3), Row(2, 1))));
    }

    [Fact]
    public async Task Text_is_matched_with_a_pattern()
    {
        Assert.Equal([1, 3], await ClientsWhere(c.Email.Like("%@shop.test")));
        Assert.Equal([2, 3], await ClientsWhere(c.Name.NotLike("A%")));
        Assert.Equal([1], await ClientsWhere(c.Name.ILike("ada")));
        Assert.Equal([2, 3], await ClientsWhere(c.Name.NotILike("ada")));
        Assert.Equal([1, 2], await ClientsWhere(c.Name.SimilarTo("(A|B)%")));
        Assert.Equal([1, 2], await ClientsWhere(c.Name.MatchesRegex("^[AB]")));
        Assert.Equal([1, 2], await ClientsWhere(c.Name.MatchesRegexIgnoringCase("^[ab]")));
        Assert.Equal([3], await ClientsWhere(!c.Name.MatchesRegex("^[AB]")));
        Assert.True(await Value(Literal("100%").Like("100!%", '!')));
        Assert.False(await Value(Literal("100 a").Like("100!%", '!')));
        Assert.True(await Value(Literal("A_b").ILike("a!_B", '!')));
        Assert.True(await Value(Literal("it's").Like("%'%", '\'').IsFalse()));
        Assert.Equal([1], await ClientsWhere(c.Name.Concat("!").Like(Param<string>("Start").Concat("%")), new { Start = "Ad" }));
    }

    [Fact]
    public async Task A_value_is_chosen()
    {
        Assert.Equal(["small", "big", "small", "none"], await Rows<string>(
            Select(Case().When(o.Total > 100).Then("big").When(o.Total.IsNotNull()).Then("small").Else("none").End()).From(o).OrderBy(o.Id)));
        Assert.Equal([1, 1, 2, null], await Rows<int?>(
            Select(Case(o.Status).When("placed").Then(1).When("paid").Then(2).End()).From(o).OrderBy(o.Id)));
        Assert.Equal([0m, 0m, 75.25m, 0m], await Rows<decimal>(
            Select(Case().When(o.Status == "paid").Then(o.Total).Else(0).End()).From(o).OrderBy(o.Id)));
        Assert.Equal(["none", "250.50"], await Rows<string>(
            Select(Coalesce(o.Total.Cast<string>(), "none")).From(o).Where(o.Id.In(11, 13)).OrderBy(o.Id.Desc())));
        Assert.Equal([3], await OrdersIdsWithout("placed", "paid"));
        Assert.Equal(3, await Value(Greatest(Literal(1), 3, 2)));
        Assert.Equal(1, await Value(Least(Literal(2), 3, 1)));
    }

    private async Task<IReadOnlyList<int>> OrdersIdsWithout(string first, string second) => await Rows<int>(
        Select(Count(NullIf(NullIf(o.Status, first), second)).Cast<int>() + 2).From(o));

    [Fact]
    public void A_comparison_with_null_is_a_design_error()
    {
        Assert.Throws<DesignError>(() => o.Status == Null);
        Assert.Throws<DesignError>(() => o.Status != Null);
        Assert.Throws<DesignError>(() => o.Status.In("paid", Null));
        Assert.Throws<DesignError>(() => o.Status.NotIn("paid", Null));
        Assert.Throws<DesignError>(() => o.Total.Between(1, Null));
        Assert.Throws<DesignError>(() => o.Total.NotBetween(Null, 5));
        Assert.Throws<DesignError>(() => Case(o.Status).When(Null));
        Assert.Throws<DesignError>(() => Case(o.Status).When("paid").Then(1).When(Null));
        Assert.Equal("o.placed_on is distinct from null", o.PlacedOn.IsDistinctFrom(Null).ToString());
    }
}
