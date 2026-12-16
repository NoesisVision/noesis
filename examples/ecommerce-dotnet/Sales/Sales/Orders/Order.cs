using System.Collections.Immutable;
using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations.Logical;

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
    public bool IsPlaced { get; private set; }
    private readonly List<Item> _items;
    public IReadOnlyList<Item> Items => _items;
    public IEnumerable<ProductAmount> ProductAmounts => _items.Select(item => item.ProductAmount);

    private Order(OrderId id, Money maxTotalCost, bool isPlaced, IEnumerable<Item> items)
    {
        Id = id;
        MaxTotalCost = maxTotalCost;
        IsPlaced = isPlaced;
        _items = items.ToList();
    }

    public static Order RestoreFrom(OrderId id, Money maxTotalCost, bool isPlaced, IEnumerable<Item> items) =>
        new(id, maxTotalCost, isPlaced, items);

    public void Add(ProductAmount productAmount)
    {
        if (IsPlaced)
            throw new DomainError();
        if (TryGetItem(productAmount.ProductUnit, out var item))
            item.Add(productAmount);
        else
            _items.Add(Item.For(productAmount));
    }

    public void ConfirmPrices(Offer offer, PriceChangesPolicy priceChangesPolicy) =>
        ConfirmPrices(offer.Quotes, priceChangesPolicy, new FinalConfirmation());

    public void ConfirmPrices(Offer offer, PriceChangesPolicy priceChangesPolicy, DateTime agreementExpiresOn) =>
        ConfirmPrices(offer.Quotes, priceChangesPolicy, new TemporaryConfirmation(agreementExpiresOn));

    private void ConfirmPrices(ImmutableArray<Quote> newQuotes,
        PriceChangesPolicy priceChangesPolicy,
        PriceConfirmation confirmation)
    {
        if (IsPlaced)
            throw new DomainError();
        if (!newQuotes.All(quote => HasMatchingItemFor(quote.ProductAmount)))
            throw new DomainError();
        if (!newQuotes.All(quote => CanChangePriceFor(quote.ProductAmount)))
            throw new DomainError();
        var oldQuotes = _items
            .Select(i => i.PriceAgreement switch
            {
                TemporaryAgreement temporary => new Quote(i.ProductAmount, temporary.Price),
                FinalAgreement final => new Quote(i.ProductAmount, final.Price),
                NoAgreement => (Quote?)null,
            })
            .OfType<Quote>()
            .ToImmutableArray();
        if (!priceChangesPolicy.CanChangePrices(oldQuotes, newQuotes))
            throw new DomainError();
        foreach (var quote in newQuotes)
        {
            if (!TryGetItem(quote.ProductAmount.ProductUnit, out var item))
                throw new CorruptedDataError();
            item.ConfirmPrice(quote.Price, confirmation);
        }
    }

    private bool HasMatchingItemFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.ProductAmount.Equals(productAmount);

    private bool CanChangePriceFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.PriceAgreement.CanChangePrice();

    public void Place(DateTime now)
    {
        if (IsPlaced) return;
        if (!AllItemsHaveValidPriceAgreementOn(now)) throw new DomainError();
        IsPlaced = true;
    }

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
