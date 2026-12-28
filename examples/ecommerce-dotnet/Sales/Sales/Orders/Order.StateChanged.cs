using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NodaTime;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [Event]
    public readonly union StateChanged(Created, ProductAdded, ProductAmountIncreased, PriceAgreementSet, Placed) : StateChange;

    [Event]
    public sealed record Created(OrderId Id, Money MaxTotalCost);

    [Event]
    public sealed record ProductAdded(ProductAmount ProductAmount);

    [Event]
    public sealed record ProductAmountIncreased(ProductAmount By);

    [Event]
    public sealed record PriceAgreementSet(ProductUnit ProductUnit, PriceAgreement PriceAgreement);

    [Event]
    public sealed record Placed(Instant PlacedOn);
}
