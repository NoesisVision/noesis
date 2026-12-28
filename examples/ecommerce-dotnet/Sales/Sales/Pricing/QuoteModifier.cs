using System.Diagnostics.Contracts;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[DomainService]
internal interface QuoteModifier
{
    [Pure]
    Quote ApplyOn(Quote quote);
}
