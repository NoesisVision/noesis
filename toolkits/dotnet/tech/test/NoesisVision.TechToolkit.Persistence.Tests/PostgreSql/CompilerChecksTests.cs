using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class CompilerChecksTests
{
    [Theory]
    [InlineData("Select(o.Id).From(o).Where(o.Id == 1).GroupBy(o.Id).Having(Count() > 1).OrderBy(o.Id).Limit(1).Offset(1).ForUpdate()")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Values(\"ink\", 1).Values(\"pen\", Default)")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Select(Select(i.Sku, i.Quantity).From(i))")]
    [InlineData("Update(s).Set(s.Quantity, s.Quantity + 1).Set(s.Shelf, Null).Where(s.Sku == \"ink\")")]
    [InlineData("Select(o.Id).From(o).Join(c).On(o.ClientId == c.Id)")]
    [InlineData("Raw<int>($\"mod({o.Id}, 2)\")")]
    [InlineData("Cached(static () => Select(1))")]
    public void Correct_SQL_compiles(string statement) => Assert.Empty(Compilation.ErrorsOf(statement));

    [Theory]
    [InlineData("Select(o.Id).Join(c)")]
    [InlineData("Select(o.Id).From(o).OrderBy(o.Id).Where(o.Id == 1)")]
    [InlineData("Select(o.Id).From(o).Where(o.Id == 1).Where(o.Id == 2)")]
    [InlineData("Select(o.Id).From(o).Where(o.Id == 1).Join(c)")]
    [InlineData("Select(o.Id).From(o).Limit(1).OrderBy(o.Id)")]
    [InlineData("Select(o.Id).From(o).GroupBy(o.Id).GroupBy(o.Id)")]
    [InlineData("Select(o.Id).From(o).Limit(1).FetchFirstWithTies(1)")]
    [InlineData("Select(o.Id).From(o).Union(Select(c.Id).From(c)).OrderBy(o.Id)")]
    [InlineData("InsertInto(s, s.Sku).OnConflict()")]
    [InlineData("InsertInto(s, s.Sku).Values(\"ink\").OnConflict().DoUpdate()")]
    [InlineData("DeleteFrom(s).Where(s.Quantity == 0).Using(i)")]
    [InlineData("Update(s).Where(s.Quantity == 0)")]
    [InlineData("MergeInto(s).Using(i).On(s.Sku == i.Sku).WhenMatched().ThenInsert(s.Sku)")]
    [InlineData("MergeInto(s).Using(i).On(s.Sku == i.Sku).WhenNotMatched().ThenDelete()")]
    [InlineData("With(Cte(\"t\", Select(new { o.Id }).From(o)).UnionAll(t => Select(new { t.Columns.Id }).From(t)))")]
    [InlineData("RowNumber().OrderBy(o.Id)")]
    [InlineData("Case().When(o.Id == 1).End()")]
    [InlineData("Case().Then(1)")]
    public void A_clause_in_the_wrong_place_does_not_compile(string statement) => Assert.NotEmpty(Compilation.ErrorsOf(statement));

    [Theory]
    [InlineData("(Statement)Select(o.Id).From(o).Join(c)")]
    [InlineData("(Statement)InsertInto(s, s.Sku)")]
    [InlineData("(Statement)InsertInto(s, s.Sku).Values(\"ink\").OnConflict(s.Sku)")]
    [InlineData("(Statement)Update(s)")]
    [InlineData("(Statement)MergeInto(s).Using(i).On(s.Sku == i.Sku)")]
    [InlineData("Select(RowNumber()).From(o)")]
    [InlineData("Select(Case().When(o.Id == 1).Then(1)).From(o)")]
    [InlineData("Select(o).From(o)")]
    [InlineData("DeleteFrom(o).Returning(o)")]
    [InlineData("Select(PercentileCont(0.5)).From(o)")]
    public void An_unfinished_statement_does_not_compile(string statement) => Assert.NotEmpty(Compilation.ErrorsOf(statement));

    [Theory]
    [InlineData("o.Id == \"1\"")]
    [InlineData("o.Id == c.Name")]
    [InlineData("o.Id == Param<string>(\"Id\")")]
    [InlineData("o.Id == Select(c.Name).From(c)")]
    [InlineData("o.Id.In(Select(c.Name).From(c))")]
    [InlineData("o.Id.In(\"1\")")]
    [InlineData("o.Id.Between(1, \"2\")")]
    [InlineData("o.Id.Like(\"1%\")")]
    [InlineData("o.Total + o.PlacedOn")]
    [InlineData("o.Status + 1")]
    [InlineData("o.Status + \"!\"")]
    [InlineData("\"!\" + o.Status")]
    [InlineData("o.Id && o.Version")]
    [InlineData("o.PlacedOn == null")]
    [InlineData("Sum(o.Status)")]
    [InlineData("Coalesce(o.Total, \"none\")")]
    [InlineData("Case().When(o.Id == 1).Then(1).Else(\"one\")")]
    [InlineData("Select(o.Id).From(o).Where(o.Id)")]
    [InlineData("Select(o.Id).From(o).Union(Select(c.Name).From(c))")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Values(\"ink\")")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Values(1, \"ink\")")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Select(Select(i.Sku).From(i))")]
    [InlineData("Update(s).Set(s.Quantity, \"many\")")]
    [InlineData("o.Id == Default")]
    public void A_value_of_another_type_does_not_compile(string statement) => Assert.NotEmpty(Compilation.ErrorsOf(statement));

    [Theory]
    [InlineData("Raw<int>(input)")]
    [InlineData("Raw<int>($\"mod({input}, 2)\")")]
    [InlineData("Cached(static () => Select(Literal(input)))")]
    public void Text_from_outside_is_never_SQL(string statement) => Assert.NotEmpty(Compilation.ErrorsOf(statement));
}
