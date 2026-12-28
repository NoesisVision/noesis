using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still join tables.</summary>
[ValueObject]
public sealed class AfterFrom<TRow> : AfterTables<TRow>, Joinable<AfterFrom<TRow>>
{
    internal AfterFrom(string text) : base(text) { }

    AfterFrom<TRow> Joinable<AfterFrom<TRow>>.Append(string join) => new($"{Text}{join}");
}
