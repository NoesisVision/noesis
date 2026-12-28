using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>partition by …</c></summary>
[ValueObject]
public sealed class WindowPartition : WindowSpecification
{
    internal WindowPartition(string text) : base(text) { }

    public WindowOrder OrderBy(Ordering key, params Ordering[] keys) => new($"{Text} order by {Lists.Of(key, keys)}");
}
