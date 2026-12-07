using System.Diagnostics.Contracts;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Pricing;

[DddDomainService]
public interface OfferModifier
{
    [Pure]
    Offer ApplyOn(Offer offer);
}
