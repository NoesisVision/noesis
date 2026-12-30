using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NodaTime;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
[Table("order_items")]
internal sealed partial record OrderItemRow(
    Guid OrderId,
    Guid ProductId,
    string Unit,
    int Amount,
    decimal? AgreedPrice,
    string? AgreedCurrency,
    Instant? AgreementExpiresOn)
{
    public static OrderItemRow From(OrderId orderId, Order.Item item) => new(
        orderId.Value,
        item.ProductAmount.ProductId.Value,
        item.ProductAmount.Amount.Unit.ToStoredName(),
        item.ProductAmount.Amount.Value,
        item.PriceAgreement.Price?.Value,
        item.PriceAgreement.Price?.Currency.ToStoredName(),
        item.PriceAgreement is Order.TemporaryAgreement temporary ? temporary.ExpiresOn : null);

    public Order.Item ToItem() => new(
        ProductAmount.Of(new ProductId(ProductId), Amount, Unit.FromStoredName<AmountUnit>()),
        ToPriceAgreement());

    private Order.PriceAgreement ToPriceAgreement()
    {
        if (AgreedPrice is not decimal price)
            return new Order.NoAgreement();

        var currency = AgreedCurrency ?? throw new CorruptedDataError("An agreed price has no currency.");
        var agreedPrice = new Money(price, currency.FromStoredName<Currency>());
        return AgreementExpiresOn is Instant expiresOn
            ? new Order.TemporaryAgreement(agreedPrice, expiresOn)
            : new Order.FinalAgreement(agreedPrice);
    }
}
