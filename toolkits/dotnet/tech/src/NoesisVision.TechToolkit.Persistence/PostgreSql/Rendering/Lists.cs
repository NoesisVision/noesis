using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class Lists
{
    public static string Of<TNode>(TNode first, IEnumerable<TNode> others) where TNode : SqlNode => Of(others.Prepend(first));

    public static string Of<TNode>(IEnumerable<TNode> nodes) where TNode : SqlNode =>
        string.Join(", ", nodes.Select(node => node.Text));

    public static string NamesOf(Column first, IEnumerable<Column> others) =>
        string.Join(", ", others.Prepend(first).Select(column => column.Name));
}
