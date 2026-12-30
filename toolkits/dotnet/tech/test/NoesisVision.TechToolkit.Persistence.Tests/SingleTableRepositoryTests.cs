using System.Data;
using System.Data.Common;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class SingleTableRepositoryTests(Postgres postgres) : IAsyncDisposable
{
    private readonly ServiceProvider _services = postgres.Services(services => services
        .AddScoped<CustomerRepository>()
        .AddScoped<PermanentCustomerRepository>()
        .AddScoped<NamedCustomerRepository>());

    [Fact]
    public async Task An_added_entity_is_stored_with_version_1()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(() => customers.Save(customer));

        Assert.Equal(1, customers.VersionOf(customer));
        Assert.Equal(new CustomerRow(customer.Id, "Ada", "ada@example.com", 1), await Stored(customer.Id));
    }

    [Fact]
    public async Task An_update_stores_the_values_and_increments_the_version()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(async () =>
        {
            var customer = (await customers.Find(id))!;
            customer.Name = "Grace";
            customer.Email = null;
            await customers.Save(customer);
            Assert.Equal(2, customers.VersionOf(customer));
        });

        Assert.Equal(new CustomerRow(id, "Grace", null, 2), await Stored(id));
    }

    [Fact]
    public async Task A_stored_value_that_the_domain_refuses_is_corrupted_data_of_the_entity_and_no_mistake_of_the_client()
    {
        var id = Guid.NewGuid();
        await postgres.Execute("insert into customers (id, name, version) values (@id, '', 1)", new { id });
        await using var scope = _services.CreateAsyncScope();

        var corrupted = await Assert.ThrowsAsync<CorruptedDataError>(
            () => scope.InUnitOfWork(() => scope.Get<NamedCustomerRepository>().Find(id)));

        Assert.Equal($"The data of Customer '{id}' is corrupted: A name has text.", corrupted.Message);
    }

    [Fact]
    public async Task An_entity_that_does_not_exist_is_not_found()
    {
        await using var scope = _services.CreateAsyncScope();

        Assert.Null(await scope.InUnitOfWork(() => scope.Get<CustomerRepository>().Find(Guid.NewGuid())));
    }

    [Fact]
    public async Task An_update_based_on_a_version_that_someone_else_changed_is_refused_and_writes_nothing()
    {
        var id = await Added();
        await using var stale = _services.CreateAsyncScope();
        var staleCustomers = stale.Get<CustomerRepository>();
        var staleCustomer = (await staleCustomers.Find(id))!;
        await Rename(id, "Changed in between");

        staleCustomer.Name = "Stale";
        var refused = await Assert.ThrowsAsync<ConcurrentChangeException>(() => stale.InUnitOfWork(() => staleCustomers.Save(staleCustomer)));

        Assert.Equal(("Customer", id), (refused.Resource, refused.Id));
        Assert.Equal(new CustomerRow(id, "Changed in between", "ada@example.com", 2), await Stored(id));
    }

    [Theory]
    [InlineData(IsolationLevel.ReadCommitted, 0)]
    [InlineData(IsolationLevel.RepeatableRead, 1)]
    [InlineData(IsolationLevel.Serializable, 1)]
    public async Task A_load_begins_the_transaction_only_at_a_level_that_keeps_what_it_has_read(IsolationLevel level, int transactions)
    {
        var id = await Added();
        var name = $"load-{Guid.NewGuid():N}";
        await using var dataSource = postgres.NewDataSource(name);
        await using var services = postgres.Services(services => services
            .AddSingleton<DbDataSource>(dataSource)
            .AddSingleton(Options.Create(new UnitOfWorkOptions { IsolationLevel = level }))
            .AddScoped<CustomerRepository>());
        await using var scope = services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(async () =>
        {
            var customer = (await customers.Find(id))!;
            Assert.Equal(transactions, await OpenTransactions(name));
            customer.Name = "Grace";
            await customers.Save(customer);
            Assert.Equal(1, await OpenTransactions(name));
        });

        Assert.Equal("Grace", (await Stored(id))!.Name);
    }

    [Fact]
    public async Task A_change_by_another_request_between_the_load_and_the_save_of_one_unit_of_work_is_a_concurrent_change()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => scope.InUnitOfWork(async () =>
        {
            var customer = (await customers.Find(id))!;
            await Rename(id, "Theirs");
            customer.Name = "Mine";
            await customers.Save(customer);
        }));

        Assert.Equal("Theirs", (await Stored(id))!.Name);
    }

    [Fact]
    public async Task After_a_unit_of_work_that_only_loaded_and_threw_the_repository_forgets_what_it_loaded()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        Customer customer = null!;

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            customer = (await customers.Find(id))!;
            customer.Name = "Half done";
            throw new InvalidTimeZoneException();
        }));

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(customer)));
    }

    [Fact]
    public async Task An_entity_loaded_twice_is_two_instances_and_saving_both_is_a_design_error()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(async () =>
        {
            var (first, second) = ((await customers.Find(id))!, (await customers.Find(id))!);
            Assert.NotSame(first, second);
            first.Name = "First";
            await customers.Save(first);
            second.Name = "Second";
            await Assert.ThrowsAsync<DesignError>(() => customers.Save(second));
        });

        Assert.Equal("First", (await Stored(id))!.Name);
    }

    [Fact]
    public async Task Saving_an_instance_loaded_before_another_one_was_saved_is_a_design_error_across_units_of_work()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        var (first, second) = await scope.InUnitOfWork(async () => ((await customers.Find(id))!, (await customers.Find(id))!));

        first.Name = "First";
        await scope.InUnitOfWork(() => customers.Save(first));

        second.Name = "Second";
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(second)));
    }

    [Fact]
    public async Task Saving_an_instance_whose_aggregate_another_instance_removed_is_a_design_error()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(async () =>
        {
            var (first, second) = ((await customers.Find(id))!, (await customers.Find(id))!);
            await customers.Remove(first);
            second.Name = "Second";
            await Assert.ThrowsAsync<DesignError>(() => customers.Save(second));
        });
    }

    [Fact]
    public async Task An_instance_loaded_after_this_scope_saved_the_entity_saves()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(async () =>
        {
            var first = (await customers.Find(id))!;
            first.Name = "First";
            await customers.Save(first);
            var second = (await customers.Find(id))!;
            second.Name = "Second";
            await customers.Save(second);
        });

        Assert.Equal(new CustomerRow(id, "Second", "ada@example.com", 3), await Stored(id));
    }

    [Fact]
    public async Task A_change_by_another_request_after_this_scope_saved_is_a_concurrent_change()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        var customer = await scope.InUnitOfWork(async () =>
        {
            var loaded = (await customers.Find(id))!;
            loaded.Name = "Mine";
            await customers.Save(loaded);
            return loaded;
        });

        await Rename(id, "Theirs");

        customer.Name = "Mine again";
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => scope.InUnitOfWork(() => customers.Save(customer)));
    }

    [Fact]
    public async Task An_entity_the_repository_did_not_load_is_new_and_has_no_version_before_its_save()
    {
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        Assert.Throws<DesignError>(() => customers.VersionOf(NewCustomer()));
    }

    [Fact]
    public async Task An_entity_made_with_the_id_of_a_stored_one_is_new_to_the_repository_and_its_insert_fails()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();

        var refused = await Assert.ThrowsAsync<PostgresException>(() => scope.InUnitOfWork(() =>
            scope.Get<CustomerRepository>().Save(new Customer(id) { Name = "Grace" })));

        Assert.Equal(PostgresErrorCodes.UniqueViolation, refused.SqlState);
        Assert.Equal("Ada", (await Stored(id))!.Name);
    }

    [Fact]
    public async Task A_saved_entity_can_be_saved_again_in_the_next_unit_of_work_of_the_same_scope()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        var customer = await scope.InUnitOfWork(async () =>
        {
            var loaded = (await customers.Find(id))!;
            loaded.Name = "Once";
            await customers.Save(loaded);
            return loaded;
        });

        customer.Name = "Twice";
        await scope.InUnitOfWork(() => customers.Save(customer));

        Assert.Equal(new CustomerRow(id, "Twice", "ada@example.com", 3), await Stored(id));
    }

    [Fact]
    public async Task After_a_rollback_the_repository_forgets_what_it_loaded_and_saved_in_that_transaction()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        Customer customer = null!;

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            customer = (await customers.Find(id))!;
            customer.Name = "Rolled back";
            await customers.Save(customer);
            throw new InvalidTimeZoneException();
        }));

        // Version 2 was rolled back, so the repository no longer knows this instance.
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(customer)));
        var reloaded = await scope.InUnitOfWork(async () => (await customers.Find(id))!);
        Assert.Equal(1, customers.VersionOf(reloaded));
        Assert.Equal(new CustomerRow(id, "Ada", "ada@example.com", 1), await Stored(id));
    }

    [Fact]
    public async Task An_entity_added_in_a_rolled_back_transaction_is_forgotten()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await customers.Save(customer);
            throw new InvalidTimeZoneException();
        }));

        Assert.Throws<DesignError>(() => customers.VersionOf(customer));
        Assert.Null(await Stored(customer.Id));
    }

    [Fact]
    public async Task An_entity_added_in_a_rolled_back_transaction_is_inserted_by_its_next_save()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await customers.Save(customer);
            customer.Name = "Grace";
            await customers.Save(customer);
            throw new InvalidTimeZoneException();
        }));

        await scope.InUnitOfWork(() => customers.Save(customer));

        Assert.Equal(new CustomerRow(customer.Id, "Grace", "ada@example.com", 1), await Stored(customer.Id));
    }

    [Fact]
    public async Task An_entity_that_the_repository_inserted_with_a_command_of_its_own_is_forgotten_after_a_rollback()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        var customers = ActivatorUtilities.CreateInstance<OwnCommandRepository>(scope.ServiceProvider);

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await customers.Save(customer);
            throw new InvalidTimeZoneException();
        }));

        Assert.Throws<DesignError>(() => customers.VersionOf(customer));
        await scope.InUnitOfWork(() => customers.Save(customer));
        Assert.Equal(1, (await Stored(customer.Id))!.Version);
    }

    [Fact]
    public async Task An_entity_that_a_query_of_the_repository_read_before_a_rollback_must_be_loaded_again()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = ActivatorUtilities.CreateInstance<OwnCommandRepository>(scope.ServiceProvider);
        Customer? customer = null;

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            customer = await customers.Renamed(id, "Grace");
            throw new InvalidTimeZoneException();
        }));

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(customer!)));
    }

    [Fact]
    public async Task Entities_loaded_at_the_same_time_are_all_tracked()
    {
        var ids = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Added()));

        for (var round = 0; round < 100; round++)
        {
            await using var scope = _services.CreateAsyncScope();
            var customers = scope.Get<CustomerRepository>();

            var loaded = await Task.WhenAll(ids.Select(customers.Find));

            Assert.All(loaded, customer => Assert.Equal(1, customers.VersionOf(customer!)));
        }
    }

    [Fact]
    public async Task An_entity_added_in_a_committed_transaction_is_not_inserted_again_after_a_later_rollback()
    {
        var customer = NewCustomer();
        await using var oneConnection = postgres.NewDataSource("one connection", maxPoolSize: 1);
        await using var services = postgres.Services(services => services
            .AddSingleton<DbDataSource>(oneConnection)
            .AddScoped<CustomerRepository>());
        await using var scope = services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        await scope.InUnitOfWork(() => customers.Save(customer));
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            customer.Name = "Rolled back";
            await customers.Save(customer);
            throw new InvalidTimeZoneException();
        }));

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(customer)));
        Assert.Equal(new CustomerRow(customer.Id, "Ada", "ada@example.com", 1), await Stored(customer.Id));
    }

    [Fact]
    public async Task After_the_rollback_of_a_removal_every_entity_must_be_loaded_again()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        var (removed, other) = await scope.InUnitOfWork(async () => ((await customers.Find(id))!, (await customers.Find(id))!));

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await customers.Remove(removed);
            throw new InvalidTimeZoneException();
        }));

        other.Name = "Grace";
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(other)));
    }

    [Fact]
    public async Task A_removed_entity_cannot_be_saved()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        var customer = await scope.InUnitOfWork(async () =>
        {
            var loaded = (await customers.Find(id))!;
            await customers.Remove(loaded);
            return loaded;
        });

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Save(customer)));
        Assert.Null(await Stored(id));
    }

    [Fact]
    public async Task A_removal_deletes_the_entity_and_the_repository_forgets_it()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        var customer = await scope.InUnitOfWork(async () =>
        {
            var loaded = (await customers.Find(id))!;
            await customers.Remove(loaded);
            return loaded;
        });

        Assert.Null(await Stored(id));
        Assert.Throws<DesignError>(() => customers.VersionOf(customer));
    }

    [Fact]
    public async Task A_removal_based_on_a_version_that_someone_else_changed_is_refused_and_deletes_nothing()
    {
        var id = await Added();
        await using var stale = _services.CreateAsyncScope();
        var customers = stale.Get<CustomerRepository>();
        var customer = (await customers.Find(id))!;
        await Rename(id, "Changed in between");

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => stale.InUnitOfWork(() => customers.Remove(customer)));

        Assert.Equal(2, (await Stored(id))!.Version);
    }

    [Fact]
    public async Task A_repository_that_cannot_remove_says_so()
    {
        var id = await Added();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<PermanentCustomerRepository>();

        var refused = await Assert.ThrowsAsync<NotSupportedException>(() => scope.InUnitOfWork(async () =>
            await customers.Remove((await customers.Find(id))!)));

        Assert.Equal("Customer cannot be removed.", refused.Message);
    }

    public ValueTask DisposeAsync() => _services.DisposeAsync();

    private static Customer NewCustomer() => new(Guid.NewGuid()) { Name = "Ada", Email = "ada@example.com" };

    private async Task<Guid> Added()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        await scope.InUnitOfWork(() => scope.Get<CustomerRepository>().Save(customer));

        return customer.Id;
    }

    // Acts as another request.
    private async Task Rename(Guid id, string name)
    {
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();
        await scope.InUnitOfWork(async () =>
        {
            var customer = (await customers.Find(id))!;
            customer.Name = name;
            await customers.Save(customer);
        });
    }

    private Task<int> OpenTransactions(string applicationName) => postgres.Scalar<int>(
        "select count(*)::int from pg_stat_activity where application_name = @applicationName and state = 'idle in transaction'",
        new { applicationName });

    private async Task<CustomerRow?> Stored(Guid id) =>
        (await postgres.Query<CustomerRow>("select id, name, email, version from customers where id = @id", new { id })).SingleOrDefault();

    private sealed class OwnCommandRepository(TransactionProvider transaction, CancellationProvider cancellation)
        : TrackingRepository<Customer, Guid, CustomerRow>(transaction, cancellation)
    {
        private readonly TransactionProvider _transaction = transaction;

        protected override string RootTable => "customers";

        protected override string LoadSql => "select id, name, email, version from customers where id = @Id";

        protected override Task<CustomerRow?> ReadRows(SqlMapper.GridReader results) => throw new NotSupportedException();

        protected override async Task Insert(CustomerRow rows) => await (await _transaction.GetCurrent()).ExecuteAsync(
            "insert into customers (id, name, email, version) values (@Id, @Name, @Email, @Version)", rows, Cancellation);

        public async Task<Customer> Renamed(Guid id, string name) => ToTrackedAggregate(
            await (await _transaction.GetCurrent()).QuerySingleOrDefaultAsync<CustomerRow>(
                "update customers set name = @name, version = version + 1 where id = @id returning id, name, email, version",
                new { id, name }, Cancellation) ?? throw new InvalidOperationException());

        protected override async Task<bool> UpdateIfVersionMatches(CustomerRow tracked, CustomerRow current) =>
            await (await _transaction.GetCurrent()).ExecuteAsync(
                "update customers set name = @Name, version = @Version where id = @Id and version = @Version - 1", current, Cancellation) == 1;

        protected override CustomerRow ToRows(Customer customer, int version) => new(customer.Id, customer.Name, customer.Email, version);

        protected override Customer ToAggregate(CustomerRow row) => new(row.Id) { Name = row.Name, Email = row.Email };
    }
}
