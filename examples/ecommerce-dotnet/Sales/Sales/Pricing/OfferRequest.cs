using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
public readonly record struct OfferRequest(
    ClientId ClientId,
    SalesChannel SalesChannel,
    ImmutableArray<ProductAmount> ProductAmounts)
{
    public bool Equals(OfferRequest other) =>
        (ClientId, SalesChannel).Equals((other.ClientId, other.SalesChannel)) &&
        ProductAmounts.SequenceEqual(other.ProductAmounts);

    public override int GetHashCode() => (ClientId, SalesChannel).GetHashCode();

    public override string ToString() => $"Offer request for {ClientId} and {SalesChannel}";
}
