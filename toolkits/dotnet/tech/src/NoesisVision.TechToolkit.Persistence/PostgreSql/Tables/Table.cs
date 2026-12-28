using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// A table of the database. Declare one class for each:
/// <code>
/// public sealed class Orders() : Table&lt;Orders&gt;("orders")
/// {
///     public Column&lt;Guid&gt; Id =&gt; Column&lt;Guid&gt;();
///     public Column&lt;DateTime&gt; PlacedOn =&gt; Column&lt;DateTime&gt;();
/// }
/// </code>
/// Every column is a property with <c>=&gt;</c>, so that <see cref="As"/> can qualify it with the alias.
/// </summary>
[TechnicalService]
public abstract class Table<TSelf>(string name, string? schema = null) : TargetTable
    where TSelf : Table<TSelf>
{
    private readonly string _name = schema is null
        ? Identifiers.Exact(name)
        : $"{Identifiers.Exact(schema)}.{Identifiers.Exact(name)}";

    private string? _alias;

    string SqlNode.Text => _alias is null ? _name : $"{_name} as {_alias}";

    /// <summary><c>o.*</c></summary>
    public AllColumns All => new(Qualifier);

    internal string NameInQuery => _alias ?? Identifiers.Exact(name);

    private string Qualifier => _alias ?? _name;

    /// <summary><c>orders as o</c>. The columns of the returned table are <c>o.id</c> and so on.</summary>
    public TSelf As(string alias)
    {
        var aliased = (TSelf)MemberwiseClone();
        aliased._alias = Identifiers.Exact(alias);
        return aliased;
    }

    /// <summary>
    /// The column of the property that calls it: <c>PlacedOn</c> is <c>placed_on</c>. Give the <paramref name="name"/> of a
    /// column that is not called so.
    /// </summary>
    protected Column<T> Column<T>(string? name = null, [CallerMemberName] string property = "") =>
        new(Qualifier, name is null ? Identifiers.FromProperty(property) : Identifiers.Exact(name));
}
