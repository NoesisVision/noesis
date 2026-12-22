using Dapper;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>Does not support <see cref="TrackingRepository{TAggregate,TId,TRows}.Remove"/>.</summary>
public sealed class PermanentCustomerRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : TrackingRepository<Customer, Guid, CustomerRow>(transaction, cancellation)
{
    public Task<Customer?> Find(Guid id) => LoadById(id);

    protected override string RootTable => "customers";

    protected override string LoadSql => "select id, name, email, version from customers where id = @Id";

    protected override async Task<CustomerRow?> ReadRows(SqlMapper.GridReader results) =>
        await results.ReadSingleOrDefaultAsync<CustomerRow>();

    protected override Task Insert(CustomerRow rows) => throw new NotSupportedException();

    protected override Task<bool> UpdateIfVersionMatches(CustomerRow tracked, CustomerRow current) => throw new NotSupportedException();

    protected override CustomerRow ToRows(Customer customer, int version) => new(customer.Id, customer.Name, customer.Email, version);

    protected override Customer ToAggregate(CustomerRow row) => new(row.Id) { Name = row.Name, Email = row.Email };
}
