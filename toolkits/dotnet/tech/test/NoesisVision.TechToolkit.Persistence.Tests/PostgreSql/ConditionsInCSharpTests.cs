using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ConditionsInCSharpTests
{
    [Theory]
    [InlineData("o.Total > 100 ? Literal(\"big\") : Literal(\"small\")", "o.Total > 100")]
    [InlineData("Select(o.Id, o.Total.IsNull() ? o.Id : o.Version).From(o)", "o.Total.IsNull()")]
    [InlineData("o.Id == 1 && o.Version == 2 ? 1 : 2", "o.Id == 1 && o.Version == 2")]
    [InlineData("o.Id == 1 || o.Version == 2 ? 1 : 2", "o.Id == 1 || o.Version == 2")]
    [InlineData("!o.Status.Like(\"p%\") ? 1 : 2", "!o.Status.Like(\"p%\")")]
    [InlineData("c.IsVip ? 1 : 2", "c.IsVip")]
    [InlineData("(Func<int>)(() => { if (o.Id == 1) return 1; return 2; })", "o.Id == 1")]
    [InlineData("(Action)(() => { while (o.Id == 1) { } })", "o.Id == 1")]
    [InlineData("(Action)(() => { do { } while (o.Id == 1); })", "o.Id == 1")]
    [InlineData("(Action)(() => { for (; o.Id == 1;) { } })", "o.Id == 1")]
    public async Task A_condition_of_SQL_does_not_decide_in_CSharp(string statement, string condition) =>
        Assert.Equal([$"SQL103 at {condition}"], await Compilation.ProblemsOf(statement));

    [Theory]
    [InlineData("Select(o.Id).From(o).Where(o.Id == 1 && (o.Version == 2 || !(o.Total > 100)))")]
    [InlineData("o.Id == 1 & o.Version == 2 | o.Total > 100")]
    [InlineData("Case().When(o.Total > 100 || o.Id == 1).Then(\"big\").Else(\"small\").End()")]
    [InlineData("(Func<SqlExpression<bool>>)(() => { var found = o.Id == 1; found &= o.Version == 2; return found; })")]
    public async Task A_condition_of_SQL_is_combined_in_CSharp(string statement) =>
        Assert.Empty(await Compilation.ProblemsOf(statement));

    [Theory]
    [InlineData("input.Length > 3 ? o.Id == 1 : o.Id == 2")]
    [InlineData("(Func<int>)(() => { if (input.Length > 3 || input == \"\") return 1; return 2; })")]
    public async Task A_condition_of_CSharp_decides_which_SQL_is_written(string statement) =>
        Assert.Empty(await Compilation.ProblemsOf(statement));
}
