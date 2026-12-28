using Dapper;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class TypedCustomerRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : TrackingRepository<Customer, Guid, CustomerRow>(transaction, cancellation)
{
    private static readonly Customers customers = new();

    private static readonly Parameters<CustomerRow> row = Params<CustomerRow>();

    public static readonly Statement LoadCustomer =
        Select(new { customers.Id, customers.Name, customers.Email, customers.Version })
            .From(customers)
            .Where(customers.Id == Param<Guid>("Id"));

    private static readonly Statement InsertCustomer =
        InsertInto(customers, customers.Id, customers.Name, customers.Email, customers.Version)
            .Values(row.Of(r => r.Id), row.Of(r => r.Name), row.Of(r => r.Email), row.Of(r => r.Version));

    private static readonly Statement UpdateCustomer =
        Update(customers)
            .Set(customers.Name, row.Of(r => r.Name))
            .Set(customers.Email, row.Of(r => r.Email))
            .Set(customers.Version, row.Of(r => r.Version))
            .Where(customers.Id == row.Of(r => r.Id) && customers.Version == row.Of(r => r.Version) - 1);

    public Task<Customer?> Find(Guid id) => LoadById(id);

    protected override string RootTable => "customers";

    protected override string LoadSql => LoadCustomer;

    protected override async Task<CustomerRow?> ReadRows(SqlMapper.GridReader results) =>
        await results.ReadSingleOrDefaultAsync<CustomerRow>();

    protected override Task Insert(CustomerRow current) => Execute(InsertCustomer, current);

    protected override async Task<bool> UpdateIfVersionMatches(CustomerRow tracked, CustomerRow current) =>
        await Execute(UpdateCustomer, current) == 1;

    protected override CustomerRow ToRows(Customer customer, int version) => new(customer.Id, customer.Name, customer.Email, version);

    protected override Customer ToAggregate(CustomerRow loaded) => new(loaded.Id) { Name = loaded.Name, Email = loaded.Email };
}
