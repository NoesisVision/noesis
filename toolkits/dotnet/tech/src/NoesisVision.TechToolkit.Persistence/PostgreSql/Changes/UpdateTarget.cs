using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>update</c> that needs its <c>set</c>.</summary>
[ValueObject]
public sealed class UpdateTarget : TakesAssignments<AfterSet>
{
    private readonly string _text;

    internal UpdateTarget(string text) => _text = text;

    AfterSet TakesAssignments<AfterSet>.Assign(string assignment) => new($"{_text}\nset {assignment}");
}
