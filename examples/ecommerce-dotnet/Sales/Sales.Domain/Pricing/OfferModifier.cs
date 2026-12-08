using System.Diagnostics.Contracts;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[DomainService]
public interface OfferModifier
{
    [Pure]
    Offer ApplyOn(Offer offer);
}
