using System.Data.Common;
using Dapper;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

/// <summary>A root with child rows, stored and read by the types that <c>[Table]</c> adds to the rows.</summary>
public sealed class GeneratedTableTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly StoredBasketRow.Table Baskets = new();

    private static readonly StoredBasketRow.Columns Basket = StoredBasketRow.Parameters;

    private static readonly StoredBasketItemRow.Table Items = new();

    private static readonly Statement LoadBasket = Select(Baskets.Row).From(Baskets).Where(Baskets.Id == Basket.Id);

    private static readonly Statement LoadItems =
        Select(Items.Row).From(Items).Where(Items.BasketId == Basket.Id).OrderBy(Items.Sku);

    private static readonly Statement InsertBasket = Batch(
        InsertInto(Baskets, Baskets.Row).Values(Basket),
        InsertInto(Items, Items.Row).Select(Select(NewItems.Columns).From(NewItems)));

    private static readonly Statement SaveBasket = Save();

    private static DerivedTable<StoredBasketItemRow.Columns> NewItems => Items.Unnest("Items", "item");

    [Fact]
    public async Task Rows_are_inserted_and_read_back() => await RolledBack(async transaction =>
    {
        var (basket, items) = await Inserted(transaction);

        Assert.Equal([basket], await transaction.Rows<StoredBasketRow>(LoadBasket, new { basket.Id }));
        Assert.Equal(items, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
    });

    [Fact]
    public async Task Changes_of_a_root_and_its_child_rows_are_saved_in_one_statement() => await RolledBack(async transaction =>
    {
        var (basket, items) = await Inserted(transaction);
        var changedBasket = basket with { Owner = "Bruno", Version = 2 };
        StoredBasketItemRow[] changedItems =
        [
            new(basket.Id, "ink", 4, Shelf: null),
            items[1] with { Quantity = 9, Shelf = "C3" },
        ];

        Assert.Equal([1], await transaction.Rows<int>(SaveBasket, ChangesOf(changedBasket, items, changedItems)));
        Assert.Equal([changedBasket], await transaction.Rows<StoredBasketRow>(LoadBasket, new { basket.Id }));
        Assert.Equal(changedItems, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
    });

    [Fact]
    public async Task A_save_of_a_stale_root_writes_no_child_rows() => await RolledBack(async transaction =>
    {
        var (basket, items) = await Inserted(transaction);

        Assert.Equal([0], await transaction.Rows<int>(SaveBasket, ChangesOf(basket with { Version = 7 }, items, [])));
        Assert.Equal(items, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
    });

    [Fact]
    public async Task Named_columns_take_many_rows_of_values() => await RolledBack(async transaction =>
    {
        var (basket, _) = await Inserted(transaction);
        var insert = InsertInto(Items, Items.Row)
            .Values(new(Basket.Id, Literal("g-ink"), Literal(8), Literal("D4")))
            .Values(new(Basket.Id, Literal("g-pen"), Literal(9), Raw<string>($"null")))
            .Returning(Items.Row);

        Assert.Equal(
            [new(basket.Id, "g-ink", 8, "D4"), new(basket.Id, "g-pen", 9, Shelf: null)],
            await transaction.Rows<StoredBasketItemRow>(insert, new { basket.Id }));
    });

    [Fact]
    public void An_insert_names_only_columns() =>
        Assert.Throws<DesignError>(() => InsertInto(s, new { s.Sku, Quantity = s.Quantity + 1 }));

    [Fact]
    public void Aliased_table_keeps_its_columns()
    {
        var item = Items.As("i");

        Assert.Equal(
            "select i.basket_id as BasketId, i.sku, i.quantity, i.shelf\nfrom basket_items as i",
            Select(item.Row).From(item));
    }

    private static Statement Save()
    {
        var stored = Items.As("stored");
        var removed = ArrayParams<StoredBasketItemRow>("RemovedItems");
        var changed = Items.Unnest("ChangedItems", "changed_item");
        var added = Items.Unnest("AddedItems", "added_item");
        var root = Cte("root", Update(Baskets)
            .Set(Baskets.Owner, Basket.Owner)
            .Set(Baskets.Version, Basket.Version)
            .Where(Baskets.Id == Basket.Id && Baskets.Version == Basket.Version - 1)
            .Returning(new { Baskets.Id }));

        return With(
                root,
                Cte("removed", DeleteFrom(stored).Using(root)
                    .Where(stored.BasketId == root.Columns.Id && stored.Sku == Any(removed.Of(item => item.Sku)))),
                Cte("changed", Update(stored)
                    .Set(stored.Quantity, changed.Columns.Quantity)
                    .Set(stored.Shelf, changed.Columns.Shelf)
                    .From(root, changed)
                    .Where(stored.BasketId == root.Columns.Id && stored.Sku == changed.Columns.Sku)),
                Cte("added", InsertInto(Items, Items.Row).Select(Select(added.Columns).From(root, added))))
            .Select(Count().Cast<int>()).From(root);
    }

    private static async Task<(StoredBasketRow Basket, StoredBasketItemRow[] Items)> Inserted(DbTransaction transaction)
    {
        var basket = new StoredBasketRow(Guid.NewGuid(), "Ada", Version: 1);
        StoredBasketItemRow[] items = [new(basket.Id, "paper", 10, "A1"), new(basket.Id, "pen", 3, Shelf: null)];
        await transaction.Run(InsertBasket, new DynamicParameters(basket).WithColumns("Items", items));

        return (basket, items);
    }

    private static DynamicParameters ChangesOf(StoredBasketRow basket, StoredBasketItemRow[] tracked, StoredBasketItemRow[] current) =>
        new DynamicParameters(basket).WithChanges("Items", CollectionChanges.Between(tracked, current, item => item.Sku));
}
