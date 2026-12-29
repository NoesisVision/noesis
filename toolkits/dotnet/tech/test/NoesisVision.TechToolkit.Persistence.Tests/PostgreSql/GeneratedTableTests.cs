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

    private static readonly Statement UpdateBasket = Update(Baskets)
        .Set(Baskets.Owner, Basket.Owner)
        .Set(Baskets.Version, Basket.Version)
        .Where(Baskets.Id == Basket.Id && Baskets.Version == Basket.Version - 1);

    private static readonly Statement SaveItems = Batch(
        DeleteFrom(Items)
            .Where(Items.BasketId == Basket.Id && Items.Sku == Any(ArrayParams<StoredBasketItemRow>("RemovedItems").Of(item => item.Sku))),
        Update(Items)
            .Set(Items.Quantity, Changed.Columns.Quantity)
            .Set(Items.Shelf, Changed.Columns.Shelf)
            .From(Changed)
            .Where(Items.BasketId == Basket.Id && Items.Sku == Changed.Columns.Sku),
        InsertInto(Items, Items.Row).Select(Select(Added.Columns).From(Added)));

    private static DerivedTable<StoredBasketItemRow.Columns> NewItems => Items.Unnest("Items", "item");

    private static DerivedTable<StoredBasketItemRow.Columns> Changed => Items.Unnest("ChangedItems", "changed_item");

    private static DerivedTable<StoredBasketItemRow.Columns> Added => Items.Unnest("AddedItems", "added_item");

    [Fact]
    public async Task Rows_are_inserted_and_read_back() => await RolledBack(async transaction =>
    {
        var (basket, items) = await Inserted(transaction);

        Assert.Equal([basket], await transaction.Rows<StoredBasketRow>(LoadBasket, new { basket.Id }));
        Assert.Equal(items, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
    });

    [Fact]
    public async Task Changes_of_a_root_and_its_child_rows_are_saved_by_the_types_of_the_rows() => await RolledBack(async transaction =>
    {
        var (basket, items) = await Inserted(transaction);
        var changedBasket = basket with { Owner = "Bruno", Version = 2 };
        StoredBasketItemRow[] changedItems =
        [
            new(basket.Id, "ink", 4, Shelf: null),
            items[1] with { Quantity = 9, Shelf = "C3" },
        ];

        await transaction.Run(UpdateBasket, changedBasket);
        await transaction.Run(SaveItems, ChangesOf(changedBasket, items, changedItems));

        Assert.Equal([changedBasket], await transaction.Rows<StoredBasketRow>(LoadBasket, new { basket.Id }));
        Assert.Equal(changedItems, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
    });

    [Fact]
    public async Task A_row_takes_the_place_of_a_removed_one_in_a_unique_index() => await RolledBack(async transaction =>
    {
        await transaction.ExecuteAsync(
            "create temporary table basket_items (like public.basket_items including all, unique (basket_id, shelf)) on commit drop",
            null, TestContext.Current.CancellationToken);
        var basket = new StoredBasketRow(Guid.NewGuid(), "Ada", Version: 1);
        StoredBasketItemRow[] items = [new(basket.Id, "a", 1, "A1"), new(basket.Id, "b", 1, "B1"), new(basket.Id, "c", 1, "C1")];
        await transaction.Run(InsertBasket, new DynamicParameters(basket).WithColumns("Items", items));
        StoredBasketItemRow[] current = [items[1] with { Shelf = "A1" }, items[2], new(basket.Id, "d", 1, "B1")];

        await transaction.Run(SaveItems, ChangesOf(basket, items, current));

        Assert.Equal(current, await transaction.Rows<StoredBasketItemRow>(LoadItems, new { basket.Id }));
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
