using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[ValueObject]
internal sealed class LateralTable(TableReference table) : TableReference
{
    string SqlNode.Text => $"lateral {table.Text}";
}
