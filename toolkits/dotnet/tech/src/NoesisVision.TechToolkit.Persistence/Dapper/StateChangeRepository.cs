using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Domain;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>
/// Base repository of a root with state changes. The state changes only tell whether there is anything to save: without
/// new ones, <c>Save</c> writes nothing and the version stays. The state changes themselves are not stored.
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
    private protected override bool HasChanges(TAggregate aggregate, Tracked? tracked) =>
        StateChangesOf(aggregate) > (tracked?.StateChanges ?? 0);

    // A root never forgets its new state changes, so a second save of an instance must skip those of the first.
    private protected override int StateChangesOf(TAggregate aggregate) => aggregate.NewStateChanges.Count;
}
