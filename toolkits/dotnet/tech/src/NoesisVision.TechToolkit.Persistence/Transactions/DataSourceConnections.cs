using System.Data.Common;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
internal sealed class DataSourceConnections(DbDataSource dataSource, CancellationProvider cancellation) : DatabaseConnections
{
    public async ValueTask<DbConnection> Open() => await dataSource.OpenConnectionAsync(cancellation.Token);

    public CancellationToken Cancellation => cancellation.Token;
}
