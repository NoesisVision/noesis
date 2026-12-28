using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NodaTime;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>No agreed price: the last three are null. A price without an expiry date is final.</summary>
[Layer("Adapters")]
[Dto]
[Table("order_items")]
internal sealed partial record OrderItemRow(
    Guid OrderId,
    Guid ProductId,
    string Unit,
    int Amount,
    decimal? AgreedPrice = null,
    string? AgreedCurrency = null,
    Instant? AgreementExpiresOn = null)
{
    public static OrderItemRow From(OrderId orderId, ProductAmount productAmount) => new(
        orderId.Value,
        productAmount.ProductId.Value,
        productAmount.Amount.Unit.ToStoredName(),
        productAmount.Amount.Value);

    public OrderItemRow WithAgreement(Order.PriceAgreement agreement) => this with
    {
        AgreedPrice = agreement.Price?.Value,
        AgreedCurrency = agreement.Price?.Currency.ToStoredName(),
        AgreementExpiresOn = agreement is Order.TemporaryAgreement temporary ? temporary.ExpiresOn : null
    };

    public Order.Item ToItem() => new(
        ProductAmount.Of(new ProductId(ProductId), Amount, Unit.FromStoredName<AmountUnit>()),
        ToPriceAgreement());

    private Order.PriceAgreement ToPriceAgreement()
    {
        if (AgreedPrice is not decimal price)
            return new Order.NoAgreement();

        var currency = AgreedCurrency ?? throw new DesignError("An agreed price has its currency.");
        var agreedPrice = new Money(price, currency.FromStoredName<Currency>());
        return AgreementExpiresOn is Instant expiresOn
            ? new Order.TemporaryAgreement(agreedPrice, expiresOn)
            : new Order.FinalAgreement(agreedPrice);
    }
}
