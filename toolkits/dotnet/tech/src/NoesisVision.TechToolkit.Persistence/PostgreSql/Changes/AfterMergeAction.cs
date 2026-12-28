using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>merge</c> with at least one <c>when</c>.</summary>
[ValueObject]
public class AfterMergeAction : DataChange, TakesMergeCases
{
    internal AfterMergeAction(string text) : base(text) { }

    string TakesMergeCases.Text => Text;
}
