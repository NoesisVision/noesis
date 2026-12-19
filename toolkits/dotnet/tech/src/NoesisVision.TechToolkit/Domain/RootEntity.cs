using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>
/// A root entity: it has an id and keeps the state changes its behaviors made
/// since it was created or loaded. <typeparamref name="TStateChange"/> is the union of all its
/// state changes. Two roots of the same type with the same id are equal.
/// </summary>
[Entity]
public abstract class RootEntity<TId, TStateChange>(TId id) : IEquatable<RootEntity<TId, TStateChange>>
    where TId : IEquatable<TId>
    where TStateChange : StateChange
{
    public TId Id { get; } = id;
    private readonly List<TStateChange> _newStateChanges = [];
    public IReadOnlyList<TStateChange> NewStateChanges => _newStateChanges;

    /// <summary>Keeps the state changes of one behavior and gives them back, for the behavior to return.</summary>
    protected IReadOnlyList<TStateChange> Record(params IReadOnlyList<TStateChange> stateChanges)
    {
        _newStateChanges.AddRange(stateChanges);
        return stateChanges;
    }

    public bool Equals(RootEntity<TId, TStateChange>? other) =>
        other is not null &&
        GetType() == other.GetType() &&
        Id.Equals(other.Id);

    public override bool Equals(object? obj) => obj is RootEntity<TId, TStateChange> other && Equals(other);

    public override int GetHashCode() => HashCode.Combine(GetType(), Id);
}
