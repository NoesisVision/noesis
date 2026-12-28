using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[ValueObject]
internal sealed class UnreadableCte(string name, string statement) : CommonTable
{
    string RecursiveCommonTable.Declaration => $"{name} as (\n{statement}\n)";
}
