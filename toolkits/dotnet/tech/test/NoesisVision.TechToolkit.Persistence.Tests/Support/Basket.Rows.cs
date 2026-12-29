namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public sealed partial class Basket
{
    /// <summary>Nested, so it reads and restores the private state of the basket.</summary>
    public sealed record Rows(BasketRow Root, IReadOnlyList<BasketItemRow> Items) : AggregateRows<BasketId>
    {
        public BasketId Id => new(Root.Id);

        public int Version => Root.Version;

        public static Rows From(Basket basket, int version) => new(
            new BasketRow(basket.Id.Value, basket._owner, version),
            [.. basket._items.Select(item => new BasketItemRow(item.Key, item.Value))]);

        public Basket ToBasket()
        {
            var basket = new Basket(Id) { _owner = Root.Owner };
            foreach (var item in Items)
                basket._items.Add(item.Sku, item.Quantity);

            return basket;
        }
    }
}
