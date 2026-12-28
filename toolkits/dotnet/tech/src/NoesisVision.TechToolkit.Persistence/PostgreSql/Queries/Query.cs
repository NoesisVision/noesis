using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// A <c>select</c>. One of a single column is also an expression, wherever one is expected:
/// <c>o.Total == Select(Max(p.Total)).From(p)</c>.
/// </summary>
[ValueObject]
public class Query<TRow> : Statement<TRow>
{
    internal Query(string text) : base(text) { }

    internal string InParentheses => $"(\n{Text}\n)";

    public AfterSetOperation<TRow> Union(Query<TRow> other) => Combine("union", other);

    public AfterSetOperation<TRow> UnionAll(Query<TRow> other) => Combine("union all", other);

    public AfterSetOperation<TRow> Intersect(Query<TRow> other) => Combine("intersect", other);

    public AfterSetOperation<TRow> IntersectAll(Query<TRow> other) => Combine("intersect all", other);

    public AfterSetOperation<TRow> Except(Query<TRow> other) => Combine("except", other);

    public AfterSetOperation<TRow> ExceptAll(Query<TRow> other) => Combine("except all", other);

    internal AfterSetOperation<TRow> Combine<TOther>(string operation, Query<TOther> other) =>
        new($"{InParentheses}\n{operation}\n{other.InParentheses}");
}
