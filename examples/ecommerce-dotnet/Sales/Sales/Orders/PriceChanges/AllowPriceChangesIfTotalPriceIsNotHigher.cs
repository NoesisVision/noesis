using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[DomainService]
[Definition("A VIP client never gets a worse total price than the one already confirmed: " +
            "new prices of products whose confirmed prices are still valid may not add up to more.")]
internal sealed class AllowPriceChangesIfTotalPriceIsNotHigher : PriceChangesPolicy
{
    public bool CanChangePrices(ImmutableArray<Quote> oldQuotes, ImmutableArray<Quote> newQuotes)
    {
        var confirmedAgain = PricesFor(GetProductAmounts(oldQuotes), newQuotes);
        if (confirmedAgain.IsEmpty)
            return true;

        var confirmedBefore = PricesFor(GetProductAmounts(newQuotes), oldQuotes);
        return Sum(confirmedAgain) <= Sum(confirmedBefore);
    }

    private static HashSet<ProductAmount> GetProductAmounts(ImmutableArray<Quote> quotes) =>
        [.. quotes.Select(quote => quote.ProductAmount)];

    private static ImmutableArray<Money> PricesFor(HashSet<ProductAmount> productAmounts, ImmutableArray<Quote> quotes) =>
        [.. quotes.Where(quote => productAmounts.Contains(quote.ProductAmount)).Select(quote => quote.Price)];

    private static Money Sum(ImmutableArray<Money> prices) => Money.Sum(prices[0].Currency, prices);
}
