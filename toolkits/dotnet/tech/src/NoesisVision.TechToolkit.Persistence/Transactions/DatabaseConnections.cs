using System.Data.Common;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>Opens connections outside the scope's transaction.</summary>
[TechnicalService]
public interface DatabaseConnections
{
    /// <summary>The caller must dispose the connection.</summary>
    ValueTask<DbConnection> Open();

    /// <summary>The scope's token. Pass it to every command you run on an opened connection.</summary>
    CancellationToken Cancellation { get; }
}
