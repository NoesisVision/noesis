namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public sealed record BasketRows(BasketRow Basket, IReadOnlyList<BasketItemRow> Items) : AggregateRows<BasketId>
{
    public BasketId Id => new(Basket.Id);

    public int Version => Basket.Version;

    public static BasketRows Apply(BasketRows? rows, BasketChanged stateChange) => stateChange switch
    {
        BasketChanged.Created created => new BasketRows(new BasketRow(created.Id.Value, created.Owner, Version: 0), Items: []),
        _ when rows is null => throw new DesignError("A new basket starts with Created."),
        BasketChanged.ItemAdded added => rows with { Items = [.. rows.Items, new BasketItemRow(added.Sku, added.Quantity, Shelf: null)] },
        BasketChanged.QuantityIncreased increased => rows with
        {
            Items = rows.Items.ReplaceSingle(item => item.Sku == increased.Sku, item => item with { Quantity = item.Quantity + increased.By })
        },
        BasketChanged.ItemRemoved removed => rows with { Items = [.. rows.Items.Where(item => item.Sku != removed.Sku)] },
        _ => throw new DesignError($"{stateChange} is not applied to the rows of a basket."),
    };

    public Basket ToBasket() => Support.Basket.RestoreFrom(Id, Basket.Owner, Items.Select(item => (item.Sku, item.Quantity)));
}
