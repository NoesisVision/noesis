using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

[TechnicalService]
internal static class TypeNames
{
    private static readonly Dictionary<Type, string> Keywords = new()
    {
        [typeof(bool)] = "bool", [typeof(byte)] = "byte", [typeof(char)] = "char", [typeof(decimal)] = "decimal",
        [typeof(double)] = "double", [typeof(float)] = "float", [typeof(int)] = "int", [typeof(long)] = "long",
        [typeof(object)] = "object", [typeof(short)] = "short", [typeof(string)] = "string",
    };

    /// <summary>A type as C# writes it, without namespaces: <c>UseCase&lt;PlaceOrder, int&gt;</c>.</summary>
    public static string Display(Type type)
    {
        if (Keywords.TryGetValue(type, out var keyword)) return keyword;
        var tick = type.Name.IndexOf('`');
        return type.IsGenericType && tick > 0
            ? $"{type.Name[..tick]}<{string.Join(", ", type.GenericTypeArguments.Select(Display))}>"
            : type.Name;
    }
}
