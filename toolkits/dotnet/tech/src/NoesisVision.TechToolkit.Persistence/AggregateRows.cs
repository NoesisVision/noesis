using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

/// <summary>
/// The database rows of one aggregate. For a single table, this is the row record itself. With child tables, it is a
/// record with the root row and a list of rows per child table, and has the root row's id and version.
/// </summary>
[Dto]
public interface AggregateRows<TId>
    where TId : notnull, IEquatable<TId>
{
    TId Id { get; }

    int Version { get; }
}
