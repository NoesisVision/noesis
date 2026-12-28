namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static SqlExpression<bool> Exists<TRow>(Query<TRow> query) => new($"exists {query.InParentheses}");

    /// <summary><c>o.Id == Any(Param&lt;Guid[]>("Ids"))</c></summary>
    public static SqlExpression<T> Any<T>(SqlExpression<T[]> array) => Call<T>("any", array);

    public static SqlExpression<T> Any<T>(Query<T> query) => new($"any {query.InParentheses}");

    public static SqlExpression<T> All<T>(SqlExpression<T[]> array) => Call<T>("all", array);

    public static SqlExpression<T> All<T>(Query<T> query) => new($"all {query.InParentheses}");

    /// <summary>A searched <c>case</c>: <c>Case().When(o.Total > 100).Then("big").Else("small").End()</c>.</summary>
    public static CaseStart<bool> Case() => new("case");

    /// <summary>A simple <c>case</c>: <c>Case(o.Status).When("new").Then(1).Else(2).End()</c>.</summary>
    public static CaseStart<T> Case<T>(SqlExpression<T> value) => new($"case {value.Text}");

    public static SqlExpression<T> Coalesce<T>(SqlExpression<T> value, params SqlExpression<T>[] others) =>
        Call<T>("coalesce", [value, .. others]);

    public static SqlExpression<T> NullIf<T>(SqlExpression<T> value, SqlExpression<T> other) => Call<T>("nullif", value, other);

    public static SqlExpression<T> Greatest<T>(SqlExpression<T> value, params SqlExpression<T>[] others) =>
        Call<T>("greatest", [value, .. others]);

    public static SqlExpression<T> Least<T>(SqlExpression<T> value, params SqlExpression<T>[] others) =>
        Call<T>("least", [value, .. others]);
}
