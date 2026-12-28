using System.Data.Common;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>
/// The transaction of the current scope, started on first use. Only <see cref="UnitOfWork"/> can commit it.
/// </summary>
[TechnicalService]
public interface TransactionProvider
{
    ValueTask<DbTransaction> GetCurrent();

    /// <summary>
    /// Runs <paramref name="read"/> in the current transaction. When none has begun and the isolation level is
    /// <c>ReadCommitted</c>, which keeps nothing between two statements, it begins none: <paramref name="read"/> gets a
    /// connection that goes back to the pool right after it. For a read that locks rows, call <see cref="GetCurrent"/>
    /// first, or the locks end with the read.
    /// </summary>
    Task<TResult> Read<TResult>(Func<DbConnection, DbTransaction?, Task<TResult>> read);

    /// <summary>
    /// Calls <paramref name="rolledBack"/> once if the current unit of work ends without a commit, also when its
    /// transaction has not begun. Adding the same delegate again has no effect.
    /// </summary>
    /// <returns>
    /// <c>true</c> when the current unit of work did not have the delegate yet. Tell transactions apart by this, not by the
    /// <see cref="DbTransaction"/>: Npgsql uses the same object again for a later transaction on the same connection.
    /// </returns>
    bool OnRollback(Action rolledBack);
}
