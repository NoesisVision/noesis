using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
public readonly record struct Offer
{
    public Currency Currency { get; }

    private readonly ImmutableDictionary<ProductUnit, Quote> _items;

    public int Count => _items.Count;

    public ImmutableArray<Quote> Quotes => [.. _items.Values];

    public ImmutableArray<ProductAmount> ProductAmounts => [.. _items.Values.Select(quote => quote.ProductAmount)];

    public Money TotalPrice => Money.Sum(Currency, Quotes.Select(quote => quote.Price));

    private Offer(Currency currency, IEnumerable<Quote> quotes)
    {
        var items = quotes
            .GroupBy(quote => quote.ProductAmount.ProductUnit)
            .ToImmutableDictionary(sameUnit => sameUnit.Key, sameUnit => SumOf(sameUnit));
        if (items.Count == 0)
            throw new DomainError("An offer has at least one product.");
        if (items.Values.Any(quote => quote.Price.Currency != currency))
            throw new DomainError("All prices of an offer are in the currency of the offer.");

        _items = items;
        Currency = currency;
    }

    public static Offer FromQuotes(Currency currency, params Quote[] quotes) => new(currency, quotes);
    public static Offer FromQuotes(Currency currency, IEnumerable<Quote> quotes) => new(currency, quotes);

    internal static Offer WithBasePrices(ImmutableArray<ProductAmount> productAmounts, BasePrices basePrices) =>
        FromQuotes(
            Currency.PLN,
            productAmounts.Select(productAmount => new Quote(productAmount, basePrices.GetFor(productAmount))));

    private static Quote SumOf(IEnumerable<Quote> quotes) => quotes.Aggregate((sum, quote) => sum + quote);

    /// <summary>The price of a product in a unit, or null when the offer does not have it.</summary>
    public Money? PriceOf(ProductUnit productUnit) =>
        _items.TryGetValue(productUnit, out var quote) ? quote.Price : null;

    internal Offer Apply(OfferModifier offerModifier) => offerModifier.ApplyOn(this);

    internal Offer ApplyToEachQuote(QuoteModifier quoteModifier) =>
        FromQuotes(Currency, Quotes.Select(quote => quote.Apply(quoteModifier)));

    internal Offer Apply(ExchangeRate exchangeRate) =>
        FromQuotes(
            exchangeRate.Currency,
            Quotes.Select(quote => quote.ChangePrice(exchangeRate.ConvertFromZlotys(quote.Price))));

    public bool Equals(Offer other) =>
        Currency == other.Currency &&
        Count == other.Count &&
        _items.All(item => other._items.TryGetValue(item.Key, out var quote) && quote == item.Value);

    public override int GetHashCode() => HashCode.Combine(Currency, Count, TotalPrice);

    public override string ToString() => $"Offer with total price: {TotalPrice}";
}
