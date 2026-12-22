using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Roots of the same type with the same id are equal.</summary>
[Entity]
public abstract class RootEntity<TId>(TId id) : IEquatable<RootEntity<TId>>
    where TId : IEquatable<TId>
{
    public TId Id { get; } = id;

    public bool Equals(RootEntity<TId>? other) =>
        other is not null &&
        GetType() == other.GetType() &&
        Id.Equals(other.Id);

    public override bool Equals(object? obj) => obj is RootEntity<TId> other && Equals(other);

    public override int GetHashCode() => HashCode.Combine(GetType(), Id);
}

/// <summary>A root entity that keeps the state changes made since it was created or loaded.</summary>
[Entity]
public abstract class RootEntity<TId, TStateChange>(TId id) : RootEntity<TId>(id)
    where TId : IEquatable<TId>
    where TStateChange : StateChange
{
    private readonly List<TStateChange> _newStateChanges = [];
    public IReadOnlyList<TStateChange> NewStateChanges => _newStateChanges;

    /// <summary>
    /// Applies the changes, keeps them and returns them, so a behavior can end with <c>return Record(...)</c>.
    /// </summary>
    protected IReadOnlyList<TStateChange> Record(params IReadOnlyList<TStateChange> stateChanges)
    {
        foreach (var stateChange in stateChanges)
        {
            Apply(stateChange);
            _newStateChanges.Add(stateChange);
        }

        return stateChanges;
    }

    /// <summary>Restores the state from past changes. They are not new, so they are not kept.</summary>
    protected void Replay(IEnumerable<TStateChange> stateChanges)
    {
        foreach (var stateChange in stateChanges)
            Apply(stateChange);
    }

    /// <summary>
    /// Sets the state that the change describes, and nothing more: the behavior has already checked the rules, and
    /// chosen new ids and times.
    /// </summary>
    protected abstract void Apply(TStateChange stateChange);
}
