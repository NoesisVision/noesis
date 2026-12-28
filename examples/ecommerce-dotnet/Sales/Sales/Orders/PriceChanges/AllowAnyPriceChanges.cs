using MyCompany.ECommerce.Sales.Pricing;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
internal sealed class AllowAnyPriceChanges : PriceChangesPolicy
{
    public bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes) => true;
}
