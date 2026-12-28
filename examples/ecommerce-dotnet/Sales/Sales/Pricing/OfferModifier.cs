using System.Diagnostics.Contracts;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[DomainService]
internal interface OfferModifier
{
    [Pure]
    Offer ApplyOn(Offer offer);
}
