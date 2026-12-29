using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.Tests.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class StateChangeRepositoryTests(Postgres postgres) : IAsyncDisposable
{
    private readonly ServiceProvider _services = postgres.Services(services => services.AddScoped<BasketRepository>());

    [Fact]
    public async Task A_new_root_is_inserted_with_all_its_changes_as_version_1()
    {
        var basket = Basket.New("Ada");
        basket.Add("pen", 2);
        basket.Add("pen", 3);
        basket.Add("paper", 1);

        await InScope(baskets => baskets.Save(basket));

        Assert.Equal("Ada: 1 paper, 5 pen", await Stored(basket.Id));
        Assert.Equal(1, await Version(basket.Id));
    }

    [Fact]
    public async Task A_save_writes_only_the_rows_that_changed_and_increments_the_version()
    {
        var id = await Saved();
        var before = await RowVersions(id);

        await Edit(id, basket =>
        {
            basket.Add("pen", 1);
            basket.Remove("ink");
            basket.Add("glue", 4);
        });

        var after = await RowVersions(id);
        Assert.Equal("Ada: 4 glue, 1 paper, 3 pen", await Stored(id));
        Assert.Equal(["glue", "pen"], after.Except(before).Select(row => row.Key).Order());
        Assert.Equal(2, await Version(id));
    }

    [Fact]
    public async Task Saves_of_one_instance_apply_each_change_once()
    {
        var basket = Basket.New("Ada");
        basket.Add("pen", 2);

        await InScope(async baskets =>
        {
            await baskets.Save(basket);
            basket.Add("pen", 3);
            await baskets.Save(basket);
            basket.Add("pen", 4);
            await baskets.Save(basket);
        });

        Assert.Equal("Ada: 9 pen", await Stored(basket.Id));
        Assert.Equal(3, await Version(basket.Id));
    }

    [Fact]
    public async Task A_save_without_new_changes_writes_nothing()
    {
        var id = await Saved();

        await Edit(id, basket => basket.Remove("not there"));

        Assert.Equal(1, await Version(id));
    }

    [Fact]
    public async Task A_column_that_the_rows_leave_out_keeps_its_value()
    {
        var id = await Saved();
        await postgres.Execute("update basket_items set shelf = 'A1' where basket_id = @id", new { id = id.Value });

        await Edit(id, basket => basket.Add("pen", 1));

        Assert.Equal(["A1", "A1", "A1"], await postgres.Query<string>("select shelf from basket_items where basket_id = @id", new { id = id.Value }));
    }

    [Fact]
    public async Task A_save_based_on_a_version_that_someone_else_changed_is_refused_and_writes_nothing()
    {
        var id = await Saved();

        var refused = await Assert.ThrowsAsync<ConcurrentChangeException>(() => Edit(id, async basket =>
        {
            basket.Add("pen", 1);
            await Edit(id, theirs => theirs.Add("paper", 1));
        }));

        Assert.Equal($"Basket '{id.Value}' was changed by another request.", refused.Message);
        Assert.Equal("Ada: 1 ink, 2 paper, 2 pen", await Stored(id));
    }

    [Fact]
    public async Task Saving_two_instances_of_one_root_is_a_design_error()
    {
        var id = await Saved();

        await Assert.ThrowsAsync<DesignError>(() => InScope(async baskets =>
        {
            var (first, second) = ((await baskets.Find(id))!, (await baskets.Find(id))!);
            first.Add("pen", 1);
            await baskets.Save(first);
            second.Add("pen", 1);
            await baskets.Save(second);
        }));
    }

    [Fact]
    public async Task A_new_root_whose_save_was_rolled_back_is_inserted_whole_by_the_next_save()
    {
        var basket = Basket.New("Ada");
        basket.Add("pen", 2);
        await using var scope = _services.CreateAsyncScope();
        var baskets = scope.Get<BasketRepository>();
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await baskets.Save(basket);
            throw new InvalidTimeZoneException();
        }));

        basket.Add("pen", 1);
        await scope.InUnitOfWork(() => baskets.Save(basket));

        Assert.Equal("Ada: 3 pen", await Stored(basket.Id));
        Assert.Equal(1, await Version(basket.Id));
    }

    [Fact]
    public async Task A_new_root_whose_save_was_rolled_back_can_be_saved_again_without_another_change()
    {
        var basket = Basket.New("Ada");
        basket.Add("pen", 2);
        await using var scope = _services.CreateAsyncScope();
        var baskets = scope.Get<BasketRepository>();
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await baskets.Save(basket);
            throw new InvalidTimeZoneException();
        }));

        await scope.InUnitOfWork(() => baskets.Save(basket));

        Assert.Equal("Ada: 2 pen", await Stored(basket.Id));
    }

    [Fact]
    public async Task A_loaded_root_cannot_be_saved_after_a_rollback()
    {
        var id = await Saved();
        await using var scope = _services.CreateAsyncScope();
        var baskets = scope.Get<BasketRepository>();
        Basket basket = null!;
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            basket = (await baskets.Find(id))!;
            basket.Add("pen", 1);
            await baskets.Save(basket);
            throw new InvalidTimeZoneException();
        }));

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => baskets.Save(basket)));
    }

    [Fact]
    public async Task A_root_that_was_not_loaded_here_and_has_no_changes_cannot_be_saved()
    {
        var restored = Basket.RestoreFrom(new BasketId(Guid.NewGuid()), []);

        await Assert.ThrowsAsync<DesignError>(() => InScope(baskets => baskets.Save(restored)));
    }

    [Fact]
    public async Task A_root_loaded_by_another_repository_is_refused_by_the_primary_key()
    {
        var id = await Saved();
        Basket loadedElsewhere = null!;
        await InScope(async baskets => loadedElsewhere = (await baskets.Find(id))!);
        loadedElsewhere.Add("pen", 1);

        var refused = await Assert.ThrowsAsync<PostgresException>(() => InScope(baskets => baskets.Save(loadedElsewhere)));

        Assert.Equal(PostgresErrorCodes.UniqueViolation, refused.SqlState);
        Assert.Equal("Ada: 1 ink, 1 paper, 2 pen", await Stored(id));
    }

    [Fact]
    public async Task A_removed_root_is_deleted()
    {
        var id = await Saved();

        await InScope(async baskets => await baskets.Remove((await baskets.Find(id))!));

        Assert.Equal(0, await postgres.Scalar<int>("select count(*)::int from baskets where id = @id", new { id = id.Value }));
    }

    /// <summary>The test to copy for an aggregate of your own: its rows must hold the whole state.</summary>
    [Fact]
    public void A_root_is_restored_from_its_rows_as_it_was_after_every_change()
    {
        string[] skus = ["pen", "ink", "paper"];
        for (var seed = 0; seed < 200; seed++)
        {
            var random = new Random(seed);
            var basket = Basket.New("Ada");
            for (var step = 0; step < 20; step++)
            {
                if (random.Next(3) == 0)
                    basket.Remove(skus[random.Next(skus.Length)]);
                else
                    basket.Add(skus[random.Next(skus.Length)], random.Next(1, 9));

                Assert.Equal(basket.Describe(), Basket.Rows.From(basket, version: 1).ToBasket().Describe());
            }
        }
    }

    public ValueTask DisposeAsync() => _services.DisposeAsync();

    private async Task<BasketId> Saved()
    {
        var basket = Basket.New("Ada");
        basket.Add("pen", 2);
        basket.Add("ink", 1);
        basket.Add("paper", 1);
        await InScope(baskets => baskets.Save(basket));

        return basket.Id;
    }

    private Task Edit(BasketId id, Action<Basket> edit) => Edit(id, basket =>
    {
        edit(basket);
        return Task.CompletedTask;
    });

    // Each edit has a scope of its own, as a request does.
    private Task Edit(BasketId id, Func<Basket, Task> edit) => InScope(async baskets =>
    {
        var basket = (await baskets.Find(id))!;
        await edit(basket);
        await baskets.Save(basket);
    });

    private async Task InScope(Func<BasketRepository, Task> work)
    {
        await using var scope = _services.CreateAsyncScope();
        await scope.InUnitOfWork(() => work(scope.Get<BasketRepository>()));
    }

    private async Task<string> Stored(BasketId id)
    {
        await using var scope = _services.CreateAsyncScope();

        return (await scope.InUnitOfWork(() => scope.Get<BasketRepository>().Find(id)))!.Describe();
    }

    private Task<int> Version(BasketId id) =>
        postgres.Scalar<int>("select version from baskets where id = @id", new { id = id.Value });

    // xmin changes when PostgreSQL writes the row.
    private async Task<Dictionary<string, string>> RowVersions(BasketId id) =>
        (await postgres.Query<string>("select sku || ' ' || xmin::text from basket_items where basket_id = @id", new { id = id.Value }))
        .Select(row => row.Split(' '))
        .ToDictionary(row => row[0], row => row[1]);
}
