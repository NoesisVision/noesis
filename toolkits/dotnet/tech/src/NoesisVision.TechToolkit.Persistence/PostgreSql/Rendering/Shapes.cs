using System.Reflection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class Shapes
{
    private const BindingFlags AnyConstructor = BindingFlags.Instance | BindingFlags.NonPublic;

    public static string SelectListOf<TColumns>(TColumns columns) => string.Join(", ", PropertiesOf(typeof(TColumns))
        .Select(property => WithName((SqlExpression)property.GetValue(columns)!, property.Name)));

    public static Column[] TableColumnsOf<TColumns>(TColumns columns) =>
    [
        .. PropertiesOf(typeof(TColumns)).Select(property => property.GetValue(columns) as Column
            ?? throw new DesignError($"An insert names columns of its table, and {property.Name} is another expression."))
    ];

    public static IEnumerable<SqlExpression> ExpressionsOf<TColumns>(TColumns columns) =>
        PropertiesOf(typeof(TColumns)).Select(property => (SqlExpression)property.GetValue(columns)!);

    public static string ValuesOf<TColumns>(TColumns values) =>
        string.Join(", ", PropertiesOf(typeof(TColumns)).Select(property => ((SqlExpression)property.GetValue(values)!).Untyped.Text));

    public static TColumns ColumnsOf<TColumns>(string? qualifier) => (TColumns)Activator.CreateInstance(
        typeof(TColumns),
        [.. PropertiesOf(typeof(TColumns)).Select(property => ColumnOf(property, qualifier))])!;

    public static string NamesOf<TColumns>(TColumns columns, IReadOnlyList<Column> source, bool withTypes)
    {
        var properties = PropertiesOf(typeof(TColumns));
        if (!properties.Select(property => property.GetValue(columns)).SequenceEqual(source, ReferenceEqualityComparer.Instance))
            throw new DesignError("Name every column once, in the order they come: (id, sku) => new { Id = id, Sku = sku }.");

        return string.Join(", ", properties.Select(property => withTypes
            ? $"{Identifiers.CaseInsensitive(property.Name)} {PostgresTypes.NameOf(ValueTypeOf(property))}"
            : Identifiers.CaseInsensitive(property.Name)));
    }

    public static void RequireSameColumns<TColumns, TOther>()
    {
        if (!Signature(typeof(TColumns)).SequenceEqual(Signature(typeof(TOther))))
            throw new DesignError(
                $"Both queries must have the same columns, but one has ({Description(typeof(TColumns))}) and the other ({Description(typeof(TOther))}).");
    }

    private static string WithName(SqlExpression expression, string property)
    {
        var name = Identifiers.CaseInsensitive(property);
        return expression is Column column && column.Name == name.ToLowerInvariant()
            ? expression.Text
            : $"{expression.Text} as {name}";
    }

    private static object ColumnOf(PropertyInfo property, string? qualifier)
    {
        var column = Create(typeof(Column<>), ValueTypeOf(property), qualifier, Identifiers.CaseInsensitive(property.Name));
        return property.PropertyType.GetGenericTypeDefinition() == typeof(Aggregate<>)
            ? Create(typeof(Aggregate<>), ValueTypeOf(property), column)
            : column;
    }

    private static object Create(Type type, Type valueType, params object?[] arguments) =>
        Activator.CreateInstance(type.MakeGenericType(valueType), AnyConstructor, null, arguments, null)!;

    private static PropertyInfo[] PropertiesOf(Type columns)
    {
        var parameters = columns.GetConstructors() is [var constructor] ? constructor.GetParameters() : [];
        PropertyInfo[] properties = [.. parameters.Select(parameter => columns.GetProperty(parameter.Name!)).OfType<PropertyInfo>()];

        return properties.Length > 0 && properties.Length == parameters.Length && properties.All(property => IsColumn(property.PropertyType))
            ? properties
            : throw new DesignError(
                "Name columns with an anonymous type that holds only expressions: new { o.Id, Total = Sum(i.Price), Level = Literal(1) }.");
    }

    private static bool IsColumn(Type type) =>
        type.IsGenericType && type.GetGenericTypeDefinition() is var definition
        && (definition == typeof(SqlExpression<>) || definition == typeof(Column<>) || definition == typeof(Aggregate<>));

    private static Type ValueTypeOf(PropertyInfo property) => property.PropertyType.GetGenericArguments()[0];

    private static IEnumerable<(string, Type)> Signature(Type columns) =>
        PropertiesOf(columns).Select(property => (property.Name, ValueTypeOf(property)));

    private static string Description(Type columns) =>
        string.Join(", ", Signature(columns).Select(column => $"{column.Item2.Name} {column.Item1}"));
}
