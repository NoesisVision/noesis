using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A column of the result by its number, from 1: <c>order by 1</c>.</summary>
[ValueObject]
public sealed class Position : Ordering
{
    private readonly int _number;

    internal Position(int number) => _number = number;

    string SqlNode.Text => $"{_number}";

    public SortKey Asc() => new($"{_number} asc");

    public SortKey Desc() => new($"{_number} desc");
}
