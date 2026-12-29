using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [Layer("Adapters")]
    [Dto]
    public sealed record Rows(OrderRow Root, IReadOnlyList<OrderItemRow> Items) : AggregateRows<OrderId>
    {
        public OrderId Id => new(Root.Id);
        public int Version => Root.Version;

        public static Rows From(Order order, int version) => new(
            new OrderRow(
                order.Id.Value,
                order.MaxTotalCost.Value,
                order.MaxTotalCost.Currency.ToStoredName(),
                order.PlacedOn,
                version),
            [.. order._items.Values.Select(item => OrderItemRow.From(order.Id, item))]);

        public Order ToOrder()
        {
            var order = new Order(Id) { MaxTotalCost = Root.GetMaxTotalCost(), PlacedOn = Root.PlacedOn };
            foreach (var item in Items) order.AddItem(item.ToItem());
            return order;
        }
    }
}
