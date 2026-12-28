using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
[Definition("A VIP client never gets a worse total price than the one already confirmed: " +
            "new prices of products whose confirmed prices are still valid may not add up to more.")]
public class AllowPriceChangesIfTotalPriceIsNotHigher : PriceChangesPolicy
{
    public bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes)
    {
        var confirmedBefore = oldQuotes
            .Where(oldQuote => newQuotes.Any(newQuote => newQuote.ProductAmount == oldQuote.ProductAmount))
            .ToImmutableArray();
        if (confirmedBefore.IsEmpty)
            return true;

        var confirmedAgain = newQuotes
            .Where(newQuote => confirmedBefore.Any(oldQuote => oldQuote.ProductAmount == newQuote.ProductAmount));
        return GetTotalPrice(confirmedAgain) <= GetTotalPrice(confirmedBefore);
    }

    private static Money GetTotalPrice(IEnumerable<Quote> quotes) => quotes
        .Select(quote => quote.Price)
        .Aggregate((totalPrice, price) => totalPrice + price);
}
