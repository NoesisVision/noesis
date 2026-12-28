using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>update … from</c> or a <c>delete … using</c>, which can still join tables.</summary>
[ValueObject]
public sealed class ChangeWithTables : ChangeOfTables, Joinable<ChangeWithTables>
{
    internal ChangeWithTables(string text) : base(text) { }

    ChangeWithTables Joinable<ChangeWithTables>.Append(string join) => new($"{Text}{join}");
}
