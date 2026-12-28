using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>An order as it is stored.</summary>
[Layer("Adapters")]
[Dto]
public sealed record OrderRows(OrderRow Root, IReadOnlyList<OrderItemRow> Items) : AggregateRows<OrderId>
{
    public OrderId Id => new(Root.Id);
    public int Version => Root.Version;

    /// <summary>Must agree with how <see cref="Order"/> applies the same change; OrderRowsTests checks it.</summary>
    public static OrderRows Apply(OrderRows? rows, Order.StateChanged stateChange) => stateChange switch
    {
        Order.Created created => new OrderRows(
            new OrderRow(
                created.Id.Value,
                created.MaxTotalCost.Value,
                created.MaxTotalCost.Currency.ToString(),
                PlacedOn: null,
                Version: 0),
            Items: []),
        _ when rows is null => throw new DesignError("A new order starts with Created."),
        Order.ProductAdded added => rows with { Items = [.. rows.Items, RowOf(added.ProductAmount)] },
        Order.ProductAmountIncreased increased => rows.ChangeItem(
            increased.By.ProductUnit,
            item => item with { Amount = item.Amount + increased.By.Amount.Value }),
        Order.PriceAgreementSet set => rows.ChangeItem(
            set.ProductUnit,
            item => WithAgreement(item, set.PriceAgreement)),
        Order.Placed placed => rows with { Root = rows.Root with { PlacedOn = placed.PlacedOn } },
    };

    private static OrderItemRow RowOf(ProductAmount productAmount) => new(
        productAmount.ProductId.Value,
        productAmount.Amount.Unit.ToString(),
        productAmount.Amount.Value);

    private OrderRows ChangeItem(ProductUnit unit, Func<OrderItemRow, OrderItemRow> change) => this with
    {
        Items = Items.ReplaceSingle(item => item.ProductId == unit.ProductId.Value && item.Unit == unit.Unit.ToString(), change)
    };

    private static OrderItemRow WithAgreement(OrderItemRow item, Order.PriceAgreement agreement) => item with
    {
        AgreedPrice = agreement.Price?.Value,
        AgreedCurrency = agreement.Price?.Currency.ToString(),
        AgreementExpiresOn = agreement is Order.TemporaryAgreement temporary ? temporary.ExpiresOn : null
    };

    public Order ToOrder() => Order.RestoreFrom(
        Id,
        MoneyOf(Root.MaxTotalCost, Root.Currency),
        Root.PlacedOn,
        Items.Select(ToItem));

    public AllOrderDetails ToDetails(OrderHeader header) => new(
        Id,
        header.ClientId,
        header.SalesChannel,
        MoneyOf(Root.MaxTotalCost, Root.Currency),
        IsPlaced: Root.PlacedOn is not null,
        [.. Items.Select(ToItem).Select(item => new OrderItemDetails(item.ProductAmount, item.PriceAgreement))],
        header.InvoicingDetails,
        [.. header.Notes]);

    private static Order.Item ToItem(OrderItemRow row) => new(
        ProductAmount.Of(new ProductId(row.ProductId), row.Amount, Enum.Parse<AmountUnit>(row.Unit)),
        ToAgreement(row));

    private static Order.PriceAgreement ToAgreement(OrderItemRow row)
    {
        if (row.AgreedPrice is not { } price)
            return new Order.NoAgreement();

        var agreedPrice = MoneyOf(price, row.AgreedCurrency!);
        return row.AgreementExpiresOn is { } expiresOn
            ? new Order.TemporaryAgreement(agreedPrice, expiresOn)
            : new Order.FinalAgreement(agreedPrice);
    }

    private static Money MoneyOf(decimal value, string currency) => new(value, Enum.Parse<Currency>(currency));
}
