using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[ValueObject]
internal sealed class GroupingSet(string text) : GroupingElement
{
    string SqlNode.Text => text;
}
