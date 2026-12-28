using MyCompany.ECommerce.Sales.Pricing;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
internal interface PriceChangesPolicy
{
    bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes);
}
