using MyCompany.ECommerce.Sales.Products;
using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>An order as it is stored.</summary>
[Layer("Adapters")]
[Dto]
internal sealed record OrderRows(OrderRow Root, IReadOnlyList<OrderItemRow> Items) : AggregateRows<OrderId>
{
    public OrderId Id => new(Root.Id);
    public int Version => Root.Version;

    /// <summary>Must agree with how <see cref="Order"/> applies the same change; OrderRowsTests checks it.</summary>
    public static OrderRows Apply(OrderRows? rows, Order.StateChanged stateChange) => stateChange switch
    {
        Order.Created created => new OrderRows(OrderRow.From(created), Items: []),
        _ when rows is null => throw new DesignError("A new order starts with Created."),
        Order.ProductAdded added => rows with { Items = [.. rows.Items, OrderItemRow.From(added.ProductAmount)] },
        Order.ProductAmountIncreased increased => rows.ChangeItem(
            increased.By.ProductUnit,
            item => item with { Amount = item.Amount + increased.By.Amount.Value }),
        Order.PriceAgreementSet set => rows.ChangeItem(
            set.ProductUnit,
            item => item.WithAgreement(set.PriceAgreement)),
        Order.Placed placed => rows with { Root = rows.Root with { PlacedOn = placed.PlacedOn } },
    };

    private OrderRows ChangeItem(ProductUnit unit, Func<OrderItemRow, OrderItemRow> change) => this with
    {
        Items = Items.ReplaceSingle(
            item => item.ProductId == unit.ProductId.Value && item.Unit == unit.Unit.ToStoredName(),
            change)
    };

    public Order ToOrder() => Order.RestoreFrom(
        Id,
        Root.GetMaxTotalCost(),
        Root.PlacedOn,
        Items.Select(item => item.ToItem()));

    public AllOrderDetails ToDetails(OrderHeader header) => new(
        Id,
        header.ClientId,
        header.SalesChannel,
        Root.GetMaxTotalCost(),
        IsPlaced: Root.PlacedOn is not null,
        [.. Items.Select(item => OrderItemDetails.From(item.ToItem()))],
        header.InvoicingDetails,
        [.. header.Notes]);
}
