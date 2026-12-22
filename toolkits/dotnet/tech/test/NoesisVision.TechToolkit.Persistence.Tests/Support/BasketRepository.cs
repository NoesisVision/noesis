using Dapper;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>A repository of a root with state changes.</summary>
public sealed class BasketRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : StateChangeRepository<Basket, BasketId, BasketChanged, BasketRows>(transaction, cancellation)
{
    public Task<Basket?> Find(BasketId id) => LoadById(id);

    protected override object IdParameter(BasketId id) => id.Value;

    protected override string RootTable => "baskets";

    protected override string LoadSql => """
        select id, owner, version from baskets where id = @Id;
        select sku, quantity, shelf from basket_items where basket_id = @Id order by sku;
        """;

    protected override async Task<BasketRows?> ReadRows(SqlMapper.GridReader results)
    {
        var basket = await results.ReadSingleOrDefaultAsync<BasketRow>();
        var items = await results.ReadAsync<BasketItemRow>();

        return basket is null ? null : new BasketRows(basket, items.AsList());
    }

    protected override Basket ToAggregate(BasketRows rows) => rows.ToBasket();

    protected override BasketRows Apply(BasketRows? rows, BasketChanged stateChange) => BasketRows.Apply(rows, stateChange);

    protected override BasketRows WithVersion(BasketRows rows, int version) =>
        rows with { Basket = rows.Basket with { Version = version } };

    protected override Task Insert(BasketRows rows) => Execute(
        """
        insert into baskets (id, owner, version) values (@Id, @Owner, @Version);

        insert into basket_items (basket_id, sku, quantity, shelf)
        select @Id, item.sku, item.quantity, item.shelf
        from unnest(@ItemsSku, @ItemsQuantity, @ItemsShelf) as item (sku, quantity, shelf);
        """,
        new DynamicParameters(rows.Basket).WithColumns("Items", rows.Items));

    protected override async Task<bool> UpdateIfVersionMatches(BasketRows tracked, BasketRows current) => await ExecuteScalar<int>(
        """
        with root as (
            update baskets set owner = @Owner, version = @Version
            where id = @Id and version = @Version - 1
            returning id
        ),
        removed as (
            delete from basket_items as stored using root
            where stored.basket_id = root.id and stored.sku = any(@RemovedItemsSku)
        ),
        changed as (
            update basket_items as stored set quantity = item.quantity, shelf = item.shelf
            from root, unnest(@ChangedItemsSku, @ChangedItemsQuantity, @ChangedItemsShelf) as item (sku, quantity, shelf)
            where stored.basket_id = root.id and stored.sku = item.sku
        ),
        added as (
            insert into basket_items (basket_id, sku, quantity, shelf)
            select root.id, item.sku, item.quantity, item.shelf
            from root, unnest(@AddedItemsSku, @AddedItemsQuantity, @AddedItemsShelf) as item (sku, quantity, shelf)
        )
        select count(*)::int from root;
        """,
        new DynamicParameters(current.Basket)
            .WithChanges("Items", CollectionChanges.Between(tracked.Items, current.Items, item => item.Sku))) == 1;

    protected override async Task<bool> DeleteIfVersionMatches(BasketRows tracked) =>
        await Execute("delete from baskets where id = @Id and version = @Version", tracked.Basket) == 1;
}
