using Dapper;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>The smallest complete repository.</summary>
public sealed class CustomerRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : TrackingRepository<Customer, Guid, CustomerRow>(transaction, cancellation)
{
    public Task<Customer?> Find(Guid id) => LoadById(id);

    protected override string RootTable => "customers";

    protected override string LoadSql => "select id, name, email, version from customers where id = @Id";

    protected override async Task<CustomerRow?> ReadRows(SqlMapper.GridReader results) =>
        await results.ReadSingleOrDefaultAsync<CustomerRow>();

    protected override Task Insert(CustomerRow rows) =>
        Execute("insert into customers (id, name, email, version) values (@Id, @Name, @Email, @Version)", rows);

    protected override async Task<bool> UpdateIfVersionMatches(CustomerRow tracked, CustomerRow current) =>
        await Execute(
            "update customers set name = @Name, email = @Email, version = @Version where id = @Id and version = @Version - 1",
            current) == 1;

    protected override async Task<bool> DeleteIfVersionMatches(CustomerRow tracked) =>
        await Execute("delete from customers where id = @Id and version = @Version", tracked) == 1;

    protected override CustomerRow ToRows(Customer customer, int version) => new(customer.Id, customer.Name, customer.Email, version);

    protected override Customer ToAggregate(CustomerRow row) => new(row.Id) { Name = row.Name, Email = row.Email };
}
