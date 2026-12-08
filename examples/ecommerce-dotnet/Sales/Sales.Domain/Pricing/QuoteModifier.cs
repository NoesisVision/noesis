using System.Diagnostics.Contracts;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[DomainService]
internal interface QuoteModifier
{
    [Pure]
    Quote ApplyOn(Quote quote);
}