using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>on conflict</c> that needs its action.</summary>
[ValueObject]
public class ConflictAction : AnyConflict
{
    internal ConflictAction(string text) : base(text) { }

    /// <summary><c>do update set</c>. The row that was refused is <c>Excluded(column)</c>.</summary>
    public ConflictUpdate DoUpdate() => new(Text);
}
