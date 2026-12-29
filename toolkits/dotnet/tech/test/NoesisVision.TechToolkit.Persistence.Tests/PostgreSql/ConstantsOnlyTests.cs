using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ConstantsOnlyTests
{
    [Theory]
    [InlineData("o.Status == input", "input")]
    [InlineData("o.Status == input.Trim()", "input.Trim()")]
    [InlineData("input != o.Status", "input")]
    [InlineData("o.Id.In(1, input.Length)", "input.Length")]
    [InlineData("o.Total > input.Length", "input.Length")]
    [InlineData("o.PlacedOn < DateTime.UtcNow", "DateTime.UtcNow")]
    [InlineData("o.PlacedOn < DateTime.Parse(input)", "DateTime.Parse(input)")]
    [InlineData("c.Id == Guid.NewGuid().GetHashCode()", "Guid.NewGuid().GetHashCode()")]
    [InlineData("o.PlacedOn < new DateTime(input.Length)", "new DateTime(input.Length)")]
    [InlineData("o.PlacedOn < new DateTime(2026, 3, input.Length)", "new DateTime(2026, 3, input.Length)")]
    [InlineData("o.Id == Math.Max(1, input.Length)", "Math.Max(1, input.Length)")]
    [InlineData("o.Id == 1 + input.Length", "1 + input.Length")]
    [InlineData("c.Tags.Contains(new[] { \"gold\", input })", "new[] { \"gold\", input }")]
    [InlineData("o.Status == (SqlExpression<string>)input", "(SqlExpression<string>)input")]
    [InlineData("o.Status.Like($\"{input}%\")", "$\"{input}%\"")]
    [InlineData("Update(s).Set(s.Sku, input)", "input")]
    [InlineData("InsertInto(s, s.Sku, s.Quantity).Values(\"ink\", input.Length)", "input.Length")]
    [InlineData("Case().When(o.Id == 1).Then(input).End()", "input")]
    [InlineData("Select(input)", "input")]
    [InlineData("Row(1, input)", "input")]
    [InlineData("Interval(input)", "input")]
    public async Task A_value_that_the_code_does_not_fix_is_refused_as_a_constant(string statement, string value) =>
        Assert.Equal([$"SQL102 at {value}"], await Compilation.ProblemsOf(statement));

    [Theory]
    [InlineData("o.Status == \"placed\"")]
    [InlineData("o.Status == nameof(Orders)")]
    [InlineData("o.Total > 100")]
    [InlineData("o.Total > -1.5m")]
    [InlineData("o.PlacedOn < new DateTime(2026, 3, 31)")]
    [InlineData("o.PlacedOn < DateTime.UnixEpoch")]
    [InlineData("c.Tags.Contains(new[] { \"gold\", \"early\" })")]
    [InlineData("d.ShippedAt < Instant.FromUtc(2026, 3, 31, 12, 0) + Duration.FromHours(2) * 3")]
    [InlineData("Case().When(o.Id == 1).Then(1).Else(2)")]
    [InlineData("Row(1, \"a\")")]
    [InlineData("Interval(\"1 month\")")]
    [InlineData("Update(s).Set(s.Shelf, Null)")]
    public async Task A_value_that_the_code_fixes_is_a_constant(string statement) =>
        Assert.Empty(await Compilation.ProblemsOf(statement));

    [Theory]
    [InlineData("o.Status == Literal(input)")]
    [InlineData("o.Status == Param<string>(\"Status\")")]
    [InlineData("Select(o.Id).From(o).OrderBy(o.Id).Limit(input.Length).Offset(input.Length)")]
    public async Task A_literal_in_words_a_parameter_and_a_number_of_rows_take_any_value(string statement) =>
        Assert.Empty(await Compilation.ProblemsOf(statement));
}
