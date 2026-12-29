using Dapper;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>A repository of a root with state changes.</summary>
public sealed class BasketRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : StateChangeRepository<Basket, BasketId, BasketChanged, Basket.Rows>(transaction, cancellation)
{
    public Task<Basket?> Find(BasketId id) => LoadById(id);

    protected override object IdParameter(BasketId id) => id.Value;

    protected override string RootTable => "baskets";

    protected override string LoadSql => """
        select id, owner, version from baskets where id = @Id;
        select sku, quantity from basket_items where basket_id = @Id order by sku;
        """;

    protected override async Task<Basket.Rows?> ReadRows(SqlMapper.GridReader results)
    {
        var basket = await results.ReadSingleOrDefaultAsync<BasketRow>();
        var items = await results.ReadAsync<BasketItemRow>();

        return basket is null ? null : new Basket.Rows(basket, items.AsList());
    }

    protected override Basket ToAggregate(Basket.Rows rows) => rows.ToBasket();

    protected override Basket.Rows ToRows(Basket basket, int version) => Basket.Rows.From(basket, version);

    protected override Task Insert(Basket.Rows rows) => Execute(
        """
        insert into baskets (id, owner, version) values (@Id, @Owner, @Version);

        insert into basket_items (basket_id, sku, quantity)
        select @Id, item.sku, item.quantity
        from unnest(@ItemsSku, @ItemsQuantity) as item (sku, quantity);
        """,
        new DynamicParameters(rows.Root).WithColumns("Items", rows.Items));

    protected override async Task<bool> UpdateIfVersionMatches(Basket.Rows tracked, Basket.Rows current)
    {
        if (await Execute("update baskets set owner = @Owner, version = @Version where id = @Id and version = @Version - 1", current.Root) != 1)
            return false;

        var changes = CollectionChanges.Between(tracked.Items, current.Items, item => item.Sku);
        if (!changes.IsEmpty)
            await Execute(SaveItemsSql, new DynamicParameters(new { current.Root.Id }).WithChanges("Items", changes));

        return true;
    }

    protected override async Task<bool> DeleteIfVersionMatches(Basket.Rows tracked) =>
        await Execute("delete from baskets where id = @Id and version = @Version", tracked.Root) == 1;

    private const string SaveItemsSql = """
        delete from basket_items where basket_id = @Id and sku = any(@RemovedItemsSku);

        update basket_items as stored set quantity = item.quantity
        from unnest(@ChangedItemsSku, @ChangedItemsQuantity) as item (sku, quantity)
        where stored.basket_id = @Id and stored.sku = item.sku;

        insert into basket_items (basket_id, sku, quantity)
        select @Id, item.sku, item.quantity
        from unnest(@AddedItemsSku, @AddedItemsQuantity) as item (sku, quantity);
        """;
}
