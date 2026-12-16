using System.Collections.Immutable;
using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Aggregate]
[Tag(Tag.CoreConcept)]
[Definition("*An order is a request for products.* It is placed by a customer and contains " +
            "a list of products with their amounts. The order is placed when the customer " +
            "confirms the prices of the products.")]
public partial class Order : IEquatable<Order>
{
    public OrderId Id { get; }
    public Money MaxTotalCost { get; }
    public DateTime? PlacedOn { get; private set; }
    public bool IsPlaced => PlacedOn is not null;
    private readonly List<Item> _items;
    public IReadOnlyList<Item> Items => _items;
    public IEnumerable<ProductAmount> ProductAmounts => _items.Select(item => item.ProductAmount);

    private Order(OrderId id, Money maxTotalCost, DateTime? placedOn, IEnumerable<Item> items)
    {
        Id = id;
        MaxTotalCost = maxTotalCost;
        PlacedOn = placedOn;
        _items = items.ToList();
    }

    public static Order RestoreFrom(OrderId id, Money maxTotalCost, DateTime? placedOn, IEnumerable<Item> items) =>
        new(id, maxTotalCost, placedOn, items);

    public void Add(ProductAmount productAmount, Offer currentPrices, ExchangeRate exchangeRate)
    {
        if (IsPlaced)
            throw new DomainError();
        if (TotalPriceAfterAdding(productAmount, currentPrices) > MaxTotalCostIn(exchangeRate))
            throw new DomainError();
        if (TryGetItem(productAmount.ProductUnit, out var item))
            item.Add(productAmount);
        else
            _items.Add(Item.For(productAmount));
    }

    private Money TotalPriceAfterAdding(ProductAmount productAmount, Offer currentPrices) => currentPrices.Quotes
        .Select(quote => quote.ProductAmount.ProductUnit != productAmount.ProductUnit &&
                         TryGetItem(quote.ProductAmount.ProductUnit, out var item)
            ? item.PriceAgreement.Price ?? quote.Price
            : quote.Price)
        .Aggregate(Money.Zero(currentPrices.Currency), (total, price) => total + price);

    public void ConfirmPrices(Offer offer, ExchangeRate exchangeRate, PriceChangesPolicy priceChangesPolicy,
        DateTime now, DateTime agreementExpiresOn)
    {
        var newQuotes = offer.Quotes;
        if (IsPlaced)
            throw new DomainError();
        if (!newQuotes.All(quote => HasMatchingItemFor(quote.ProductAmount)))
            throw new DomainError();
        if (!newQuotes.All(quote => CanChangePriceFor(quote.ProductAmount)))
            throw new DomainError();
        if (_items.Any(item => item.PriceAgreement.Price is { } price && price.Currency != offer.Currency))
            throw new DomainError();
        var validQuotes = _items
            .Where(item => item.PriceAgreement.IsValidOn(now) && item.PriceAgreement.Price is not null)
            .Select(item => new Quote(item.ProductAmount, item.PriceAgreement.Price!.Value))
            .ToImmutableArray();
        if (!priceChangesPolicy.CanChangePrices(validQuotes, newQuotes))
            throw new DomainError();
        if (TotalPriceAfterConfirming(offer) > MaxTotalCostIn(exchangeRate))
            throw new DomainError();
        foreach (var quote in newQuotes)
        {
            if (!TryGetItem(quote.ProductAmount.ProductUnit, out var item))
                throw new DomainError($"The order has no {quote.ProductAmount.ProductUnit} to confirm the price of.");
            item.ConfirmPrice(quote.Price, agreementExpiresOn);
        }
    }

    private Money TotalPriceAfterConfirming(Offer offer) => _items
        .Select(item => offer.Quotes
            .Where(quote => quote.ProductAmount.ProductUnit == item.ProductAmount.ProductUnit)
            .Select(quote => (Money?)quote.Price)
            .SingleOrDefault() ?? item.PriceAgreement.Price)
        .OfType<Money>()
        .Aggregate(Money.Zero(offer.Currency), (total, price) => total + price);

    private Money MaxTotalCostIn(ExchangeRate exchangeRate) =>
        MaxTotalCost.Currency == exchangeRate.Currency
            ? MaxTotalCost
            : exchangeRate.ConvertFromZlotys(MaxTotalCost);

    private bool HasMatchingItemFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.ProductAmount.Equals(productAmount);

    private bool CanChangePriceFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.PriceAgreement.CanChangePrice();

    public Currency CurrencyOfAgreedPrices =>
        _items.Select(item => item.PriceAgreement.Price?.Currency).FirstOrDefault(currency => currency is not null)
        ?? MaxTotalCost.Currency;

    public void Place(DateTime now, ExchangeRate exchangeRate)
    {
        if (IsPlaced) return;
        if (_items.Count == 0) throw new DomainError();
        if (!AllItemsHaveValidPriceAgreementOn(now)) throw new DomainError();
        if (AgreedTotalPrice() > MaxTotalCostIn(exchangeRate)) throw new DomainError();
        PlacedOn = now;
    }

    private Money AgreedTotalPrice() => _items
        .Select(item => item.PriceAgreement.Price ??
                        throw new DomainError($"The price of {item.ProductAmount} in the order is not agreed."))
        .Aggregate((total, price) => total + price);

    private bool AllItemsHaveValidPriceAgreementOn(DateTime date) =>
        _items.All(item => item.PriceAgreement.IsValidOn(date));

    private bool TryGetItem(ProductUnit productUnit, [NotNullWhen(true)] out Item? item)
    {
        item = _items.SingleOrDefault(i => i.ProductAmount.ProductUnit.Equals(productUnit));
        return item != null;
    }

    public override bool Equals(object? obj) => obj is Order other && Equals(other);
    public bool Equals(Order? other) => other is not null && Id.Equals(other.Id);
    public override int GetHashCode() => Id.GetHashCode();
}
