using System.Diagnostics.Contracts;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[DomainService]
public interface OfferModifier
{
    [Pure]
    Offer ApplyOn(Offer offer);
}
