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
    /// Calls <paramref name="rolledBack"/> once if the current transaction ends without a commit. Call
    /// <see cref="GetCurrent"/> first. Adding the same delegate again has no effect.
    /// </summary>
    /// <returns>
    /// <c>true</c> when the current transaction did not have the delegate yet. Tell transactions apart by this, not by the
    /// <see cref="DbTransaction"/>: Npgsql uses the same object again for a later transaction on the same connection.
    /// </returns>
    bool OnRollback(Action rolledBack);
}
