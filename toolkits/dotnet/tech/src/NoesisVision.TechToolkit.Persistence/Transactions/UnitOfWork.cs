using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>
/// Commits the scope's transaction when <c>work</c> completes, rolls it back when it throws. A nested call joins the
/// running unit of work.
/// </summary>
[TechnicalService]
public interface UnitOfWork
{
    Task<TResult> Execute<TResult>(Func<Task<TResult>> work);
}
