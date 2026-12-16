using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
public class AllowPriceChangesIfTotalPriceIsLower : PriceChangesPolicy
{
    public bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes) =>
        GetTotalPrice(newQuotes) < GetTotalPrice(oldQuotes.Where(q => newQuotes.Contains(q)));

    private static Money GetTotalPrice(IEnumerable<Quote> quotes) => quotes
        .Select(quote => quote.Price)
        .Aggregate((totalPrice, price) => totalPrice + price);
}