using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
internal readonly record struct OfferRequest(
    ClientId ClientId,
    SalesChannel SalesChannel,
    ImmutableArray<ProductAmount> ProductAmounts)
{
    public bool Equals(OfferRequest other) =>
        (ClientId, SalesChannel) == (other.ClientId, other.SalesChannel) &&
        ProductAmounts.SequenceEqual(other.ProductAmounts);

    public override int GetHashCode() => (ClientId, SalesChannel).GetHashCode();

    public override string ToString() => $"Offer request for client {ClientId} and {SalesChannel}";
}
