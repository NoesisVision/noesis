using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Domain;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>
/// Base repository of a root with state changes. The current rows are the tracked ones with the new state changes
/// applied, so the root need not show its state. Without new state changes, <c>Save</c> writes nothing and the version
/// stays. The state changes themselves are not stored.
/// </summary>
[Repository]
public abstract class StateChangeRepository<TAggregate, TId, TStateChange, TRows>(
    TransactionProvider transactionProvider,
    CancellationProvider cancellation)
    : TrackingRepository<TAggregate, TId, TRows>(transactionProvider, cancellation)
    where TAggregate : RootEntity<TId, TStateChange>
    where TId : notnull, IEquatable<TId>
    where TStateChange : StateChange
    where TRows : class, AggregateRows<TId>
{
    // A root never forgets its new state changes, so a second save of an instance must skip those of the first.
    private readonly ConditionalWeakTable<TAggregate, StrongBox<int>> _savedChanges = [];

    /// <summary>
    /// The rows after the change. It must do to the rows what the root's own <c>Apply</c> does to its state, and return
    /// the rows it does not change as they are.
    /// <para>
    /// <paramref name="rows"/> is <c>null</c> for the change that creates the root. When any other change gets
    /// <c>null</c>, throw <see cref="DesignError"/>: this repository did not load the root.
    /// </para>
    /// </summary>
    protected abstract TRows Apply(TRows? rows, TStateChange stateChange);

    /// <summary>The same rows, with this version in the root row.</summary>
    protected abstract TRows WithVersion(TRows rows, int version);

    /// <summary>The tracked rows with the new state changes applied: all of them for a new root.</summary>
    protected sealed override TRows ToRows(TAggregate aggregate, int version)
    {
        var tracked = TrackedRowsOrNull(aggregate);
        var newChanges = aggregate.NewStateChanges.Skip(tracked is null ? 0 : SavedChangesOf(aggregate));
        var current = newChanges.Aggregate(tracked, Apply)
                      ?? throw new DesignError($"{typeof(TAggregate).Name} has no state changes to create it from.");

        return WithVersion(current, version);
    }

    private protected override bool HasChanges(TAggregate aggregate) =>
        aggregate.NewStateChanges.Count > SavedChangesOf(aggregate);

    private protected override void Track(TAggregate aggregate, Tracked tracked)
    {
        base.Track(aggregate, tracked);
        _savedChanges.AddOrUpdate(aggregate, new StrongBox<int>(aggregate.NewStateChanges.Count));
    }

    private int SavedChangesOf(TAggregate aggregate) =>
        _savedChanges.TryGetValue(aggregate, out var saved) ? saved.Value : 0;
}
