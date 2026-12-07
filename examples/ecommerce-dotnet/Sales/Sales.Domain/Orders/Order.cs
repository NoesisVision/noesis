using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddAggregate]
[ShortDescription("*An order is a request for products.* It is placed by a customer and contains " +
                  "a list of products with their amounts. The order is placed when the customer " +
                  "confirms the prices of the products.")]
public partial class Order : IEquatable<Order>
{
    public OrderId Id => _data.Id;

    public IEnumerable<ProductAmount> ProductAmounts => _data.Items.Select(item => item.ProductAmount);

    public void Add(ProductAmount productAmount)
    {
        if (_data.IsPlaced)
            throw new DomainError();
        if (_data.TryGetItem(productAmount.ProductUnit, out var item))
            item.Add(productAmount);
        else
            _data.Add(Item.For(productAmount));
    }

    public void ConfirmPrices(Offer offer, PriceChangesPolicy priceChangesPolicy) =>
        ConfirmPrices(offer.Quotes, priceChangesPolicy, new FinalConfirmation());

    public void ConfirmPrices(Offer offer, PriceChangesPolicy priceChangesPolicy, DateTime agreementExpiresOn) =>
        ConfirmPrices(offer.Quotes, priceChangesPolicy, new TemporaryConfirmation(agreementExpiresOn));

    private void ConfirmPrices(ImmutableArray<Quote> newQuotes,
        PriceChangesPolicy priceChangesPolicy,
        PriceConfirmation confirmation)
    {
        if (_data.IsPlaced)
            throw new DomainError();
        if (!newQuotes.All(quote => HasMatchingItemFor(quote.ProductAmount)))
            throw new DomainError();
        if (!newQuotes.All(quote => CanChangePriceFor(quote.ProductAmount)))
            throw new DomainError();
        var oldQuotes = _data.Items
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
            if (!_data.TryGetItem(quote.ProductAmount.ProductUnit, out var item))
                throw new CorruptedDataError();
            item.ConfirmPrice(quote.Price, confirmation);
        }
    }

    private bool HasMatchingItemFor(ProductAmount productAmount) =>
        _data.TryGetItem(productAmount.ProductUnit, out var item) &&
        item.ProductAmount.Equals(productAmount);

    private bool CanChangePriceFor(ProductAmount productAmount) =>
        _data.TryGetItem(productAmount.ProductUnit, out var item) &&
        item.PriceAgreement.CanChangePrice();

    public void Place(DateTime now)
    {
        if (_data.IsPlaced) return;
        if (!AllItemsHaveValidPriceAgreementOn(now)) throw new DomainError();
        _data.IsPlaced = true;
    }

    private bool AllItemsHaveValidPriceAgreementOn(DateTime date) =>
        _data.Items.All(item => item.PriceAgreement.IsValidOn(date));

    public override bool Equals(object? obj) => obj is Order other && Equals(other);
    public bool Equals(Order? other) => other is not null && Id.Equals(other.Id);
    public override int GetHashCode() => Id.GetHashCode();
}
