using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Pricing;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
public interface PriceChangesPolicy
{
    bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes);
}
