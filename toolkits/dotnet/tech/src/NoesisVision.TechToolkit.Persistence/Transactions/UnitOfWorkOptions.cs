using System.ComponentModel.DataAnnotations;
using System.Data;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[ValueObject]
public sealed class UnitOfWorkOptions
{
    /// <summary>Levels above ReadCommitted can fail with SQLSTATE 40001. The caller must then retry.</summary>
    [AllowedValues(IsolationLevel.ReadCommitted, IsolationLevel.RepeatableRead, IsolationLevel.Serializable)]
    public IsolationLevel IsolationLevel { get; init; } = IsolationLevel.ReadCommitted;
}
