using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>on conflict</c> without columns, which can only <c>do nothing</c>.</summary>
[ValueObject]
public class AnyConflict
{
    internal AnyConflict(string text) => Text = text;

    internal string Text { get; }

    public DataChange DoNothing() => new($"{Text} do nothing");
}
