using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [Event]
    public readonly union StateChanged(Created, ProductAdded, ProductAmountIncreased, PriceAgreementSet, Placed) : StateChange;

    [Event]
    public readonly record struct Created(OrderId Id, Money MaxTotalCost);

    [Event]
    public readonly record struct ProductAdded(ProductAmount ProductAmount);

    [Event]
    public readonly record struct ProductAmountIncreased(ProductAmount By);

    [Event]
    public readonly record struct PriceAgreementSet(ProductUnit ProductUnit, PriceAgreement PriceAgreement);

    [Event]
    public readonly record struct Placed(DateTime PlacedOn);
}
