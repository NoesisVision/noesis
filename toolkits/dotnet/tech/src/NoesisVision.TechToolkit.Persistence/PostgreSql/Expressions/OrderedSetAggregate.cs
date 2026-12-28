using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An aggregate that needs its order: <c>PercentileCont(0.5).WithinGroup(o.Total)</c>.</summary>
[ValueObject]
public readonly struct OrderedSetAggregate<T>
{
    private readonly string _call;

    internal OrderedSetAggregate(string call) => _call = call;

    public SqlExpression<T> WithinGroup(Ordering key) => new($"{_call} within group (order by {key.Text})");
}
