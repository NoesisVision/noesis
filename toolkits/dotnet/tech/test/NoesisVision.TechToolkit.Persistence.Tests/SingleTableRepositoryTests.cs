using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Persistence.Tests.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class SingleTableRepositoryTests(Postgres postgres) : IAsyncDisposable
{
    private readonly ServiceProvider _services = postgres.Services(services => services
        .AddScoped<CustomerRepository>()
        .AddScoped<PermanentCustomerRepository>());

    [Fact]
    public async Task An_added_entity_is_stored_with_version_1()
    {
        var customer = NewCustomer();
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await scope.InUnitOfWork(() => customers.Add(customer));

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
            await customers.Update(customer);
            Assert.Equal(2, customers.VersionOf(customer));
        });

        Assert.Equal(new CustomerRow(id, "Grace", null, 2), await Stored(id));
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
        var refused = await Assert.ThrowsAsync<ConcurrentChangeException>(() => stale.InUnitOfWork(() => staleCustomers.Update(staleCustomer)));

        Assert.Equal(("Customer", id), (refused.Resource, refused.Id));
        Assert.Equal(new CustomerRow(id, "Changed in between", "ada@example.com", 2), await Stored(id));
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
            await customers.Update(first);
            second.Name = "Second";
            await Assert.ThrowsAsync<DesignError>(() => customers.Update(second));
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
        await scope.InUnitOfWork(() => customers.Update(first));

        second.Name = "Second";
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Update(second)));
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
            await Assert.ThrowsAsync<DesignError>(() => customers.Update(second));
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
            await customers.Update(first);
            var second = (await customers.Find(id))!;
            second.Name = "Second";
            await customers.Update(second);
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
            await customers.Update(loaded);
            return loaded;
        });

        await Rename(id, "Theirs");

        customer.Name = "Mine again";
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => scope.InUnitOfWork(() => customers.Update(customer)));
    }

    [Fact]
    public async Task An_entity_the_repository_did_not_load_cannot_be_saved()
    {
        await using var scope = _services.CreateAsyncScope();
        var customers = scope.Get<CustomerRepository>();

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Update(NewCustomer())));
        Assert.Throws<DesignError>(() => customers.VersionOf(NewCustomer()));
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
            await customers.Update(loaded);
            return loaded;
        });

        customer.Name = "Twice";
        await scope.InUnitOfWork(() => customers.Update(customer));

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
            await customers.Update(customer);
            throw new InvalidTimeZoneException();
        }));

        // Version 2 was rolled back, so the repository no longer knows this instance.
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => customers.Update(customer)));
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
            await customers.Add(customer);
            throw new InvalidTimeZoneException();
        }));

        Assert.Throws<DesignError>(() => customers.VersionOf(customer));
        Assert.Null(await Stored(customer.Id));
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
        await scope.InUnitOfWork(() => scope.Get<CustomerRepository>().Add(customer));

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
            await customers.Update(customer);
        });
    }

    private async Task<CustomerRow?> Stored(Guid id) =>
        (await postgres.Query<CustomerRow>("select id, name, email, version from customers where id = @id", new { id })).SingleOrDefault();
}
