using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;
using Microsoft.Extensions.DependencyInjection;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class CachedTests(Postgres postgres) : SqlTests(postgres)
{
    private readonly Postgres _postgres = postgres;

    private static int _built;

    [Fact]
    public async Task A_statement_is_built_once_and_run_with_other_parameters()
    {
        await using var services = _postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var connections = scope.Get<DatabaseConnections>();

        Assert.Equal("Ada", await NameOf(connections, 1));
        Assert.Equal("Bruno", await NameOf(connections, 2));
        Assert.Equal(1, _built);
    }

    [Fact]
    public void A_cached_statement_is_the_same_string_and_reading_it_allocates_nothing()
    {
        var first = OrderIds();
        var before = GC.GetAllocatedBytesForCurrentThread();
        var second = OrderIds();
        var allocated = GC.GetAllocatedBytesForCurrentThread() - before;

        Assert.Same(first, second);
        Assert.Equal(0, allocated);
    }

    [Fact]
    public async Task Each_variant_is_built_once()
    {
        Assert.Equal([13, 12, 11, 10], await Rows<int>(Sorted(descending: true)));
        Assert.Equal([10, 11, 12, 13], await Rows<int>(Sorted(descending: false)));
        Assert.Same(Sorted(descending: true).Text, Sorted(descending: true).Text);
    }

    [Fact]
    public void A_statement_that_uses_a_variable_is_not_cached()
    {
        var id = 10;

        Assert.Throws<DesignError>(() => Cached(() => Select(o.Id).From(o).Where(o.Id == id)));
        Assert.Throws<DesignError>(() => Cached(true, _ => Select(o.Id).From(o).Where(o.Id == id)));
    }

    [Fact]
    public void A_statement_that_uses_a_member_of_its_object_is_not_cached() =>
        Assert.Throws<DesignError>(() => new OrdersOf("placed").Ids());

    [Fact]
    public async Task A_repository_runs_statements_of_the_DSL()
    {
        await using var services = _postgres.Services(services => services.AddScoped<TypedCustomerRepository>());
        var id = Guid.NewGuid();

        await using (var scope = services.CreateAsyncScope())
            await scope.InUnitOfWork(() => scope.Get<TypedCustomerRepository>().Save(new Customer(id) { Name = "Ada" }));
        await using (var scope = services.CreateAsyncScope())
            await scope.InUnitOfWork(async () =>
            {
                var customer = (await scope.Get<TypedCustomerRepository>().Find(id))!;
                customer.Email = "ada@shop.test";
                await scope.Get<TypedCustomerRepository>().Save(customer);
            });

        Assert.Equal(
            [new CustomerRow(id, "Ada", "ada@shop.test", 2)],
            await Rows<CustomerRow>(TypedCustomerRepository.LoadCustomer, new { Id = id }));
    }

    private static Task<string?> NameOf(DatabaseConnections connections, int id) => connections.QuerySingleOrDefault<string>(
        Cached(static () =>
        {
            _built++;
            return Select(c.Name).From(c).Where(c.Id == Param<int>("Id"));
        }),
        new { Id = id });

    private static string OrderIds() => Cached(static () => Select(o.Id).From(o));

    private static Statement Sorted(bool descending) => Cached(descending, static descending =>
        Select(o.Id).From(o).OrderBy(descending ? o.Id.Desc() : o.Id.Asc()));

    private abstract class WithStatus(string status)
    {
        protected string Status => status;
    }

    private sealed class OrdersOf(string status) : WithStatus(status)
    {
        public Statement Ids() => Cached(() => Select(o.Id).From(o).Where(o.Status == Literal(Status)));
    }
}
