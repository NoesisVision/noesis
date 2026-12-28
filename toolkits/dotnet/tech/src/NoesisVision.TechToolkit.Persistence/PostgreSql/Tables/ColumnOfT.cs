using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A column of a table, of a query in <c>from</c> or of a <c>with</c> query.</summary>
[ValueObject]
public sealed class Column<T> : SqlExpression<T>, Column
{
    private readonly string _name;

    internal Column(string? qualifier, string name) : base(qualifier is null ? name : $"{qualifier}.{name}") => _name = name;

    string Column.Name => _name;

    Type Column.ValueType => typeof(T);

    internal string Name => _name;

    internal Column<T> Of(string qualifier) => new(qualifier, _name);
}
