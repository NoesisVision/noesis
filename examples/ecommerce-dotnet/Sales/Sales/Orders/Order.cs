using System.Collections.Immutable;
using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Aggregate]
[Tag(Tag.CoreConcept)]
[Definition("*An order is a request for products.* It is placed by a customer and contains " +
            "a list of products with their amounts. The order is placed when the customer " +
            "confirms the prices of the products.")]
public partial class Order : RootEntity<OrderId, Order.StateChanged>
{
    private Money MaxTotalCost { get; set; }

    /// <summary>When the order was placed, or null while it is not placed.</summary>
    public DateTime? PlacedOn { get; private set; }

    private bool IsPlaced => PlacedOn is not null;
    private readonly List<Item> _items = [];
    private IEnumerable<ProductAmount> ProductAmounts => _items.Select(item => item.ProductAmount);

    /// <summary>The currency of the agreed prices or, while no price is agreed, of the maximum total cost.</summary>
    private Currency PricingCurrency =>
        _items.Select(item => item.PriceAgreement.Price?.Currency).FirstOrDefault(currency => currency is not null)
        ?? MaxTotalCost.Currency;

    private Order(OrderId id) : base(id) { }

    public static Order RestoreFrom(OrderId id, Money maxTotalCost, DateTime? placedOn, IEnumerable<Item> items)
    {
        var order = new Order(id) { MaxTotalCost = maxTotalCost, PlacedOn = placedOn };
        order._items.AddRange(items);
        return order;
    }

    public static Order RestoreFrom(OrderId id, IEnumerable<StateChanged> stateChanges)
    {
        var order = new Order(id);
        order.Replay(stateChanges);
        return order;
    }

    protected override void Apply(StateChanged stateChange)
    {
        switch (stateChange)
        {
            case Created created: MaxTotalCost = created.MaxTotalCost; break;
            case ProductAdded added: _items.Add(Item.For(added.ProductAmount)); break;
            case ProductAmountIncreased increased: ItemOf(increased.By.ProductUnit).Increase(increased.By); break;
            case PriceAgreementSet set: ItemOf(set.ProductUnit).Set(set.PriceAgreement); break;
            case Placed placed: PlacedOn = placed.PlacedOn; break;
            default: throw new DesignError($"{stateChange} is not applied to an order.");
        }
    }

    private Item ItemOf(ProductUnit unit) => _items.Single(item => item.Id == unit);

    public async Task<IReadOnlyList<StateChanged>> Add(
        ProductAmount productAmount,
        ClientId clientId,
        SalesChannel salesChannel,
        CalculatePrices calculatePrices,
        ExchangeRateProvider exchangeRates)
    {
        if (IsPlaced)
            throw new DomainError("Products cannot be added to a placed order.");

        var currency = PricingCurrency;
        var currentPrices = await calculatePrices.For(clientId, salesChannel, ProductAmounts.Append(productAmount), currency);
        var exchangeRate = await exchangeRates.GetFor(currency);
        if (TotalPriceAfterAdding(productAmount, currentPrices) > MaxTotalCostIn(exchangeRate))
            throw new DomainError("With this product the order would cost more than it may.");

        if (!TryGetItem(productAmount.ProductUnit, out var item))
            return Record(new ProductAdded(productAmount));
        if (item.PriceAgreement is NoAgreement)
            return Record(new ProductAmountIncreased(productAmount));
        return Record(new ProductAmountIncreased(productAmount), new PriceAgreementSet(item.Id, new NoAgreement()));
    }

    private Money TotalPriceAfterAdding(ProductAmount added, Offer currentPrices) =>
        Money.Sum(currentPrices.Currency, currentPrices.Quotes.Select(quote => PriceAfterAdding(added, quote)));

    private Money PriceAfterAdding(ProductAmount added, Quote current)
    {
        var productUnit = current.ProductAmount.ProductUnit;
        if (productUnit == added.ProductUnit)
            return current.Price;
        if (!TryGetItem(productUnit, out var item))
            return current.Price;
        return item.PriceAgreement.Price ?? current.Price;
    }

    public IReadOnlyList<StateChanged> ConfirmPrices(
        Offer offer,
        ExchangeRate exchangeRate,
        PriceChangesPolicy priceChangesPolicy,
        DateTime now,
        DateTime agreementExpiresOn)
    {
        if (IsPlaced)
            throw new DomainError("The prices of a placed order are final.");
        if (!offer.ProductAmounts.All(HasMatchingItemFor))
            throw new DomainError("The offer has a product or an amount that is not in the order.");
        if (!offer.ProductAmounts.All(CanChangePriceFor))
            throw new DomainError("The offer has a product whose price is final.");
        if (_items.Any(item => item.PriceAgreement.Price is { } price && price.Currency != offer.Currency))
            throw new DomainError("The prices of an order are agreed in one currency.");
        if (!priceChangesPolicy.CanChangePrices(QuotesValidOn(now), offer.Quotes))
            throw new DomainError("The new prices cannot replace the confirmed ones, which are still valid.");
        if (TotalPriceAfterConfirming(offer) > MaxTotalCostIn(exchangeRate))
            throw new DomainError("At these prices the order would cost more than it may.");

        List<StateChanged> changes = [];
        foreach (var item in _items)
        {
            if (offer.PriceOf(item.Id) is { } price)
                changes.Add(new PriceAgreementSet(item.Id, new TemporaryAgreement(price, agreementExpiresOn)));
        }

        return Record(changes);
    }

    private bool HasMatchingItemFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.ProductAmount == productAmount;

    private bool CanChangePriceFor(ProductAmount productAmount) =>
        TryGetItem(productAmount.ProductUnit, out var item) &&
        item.PriceAgreement.CanChangePrice();

    private bool TryGetItem(ProductUnit productUnit, [NotNullWhen(true)] out Item? item)
    {
        item = _items.SingleOrDefault(candidate => candidate.Id == productUnit);
        return item is not null;
    }

    private ImmutableArray<Quote> QuotesValidOn(DateTime date)
    {
        List<Quote> quotes = [];
        foreach (var item in _items)
        {
            if (item.PriceAgreement.IsValidOn(date) && item.PriceAgreement.Price is { } price)
                quotes.Add(new Quote(item.ProductAmount, price));
        }

        return [.. quotes];
    }

    private Money TotalPriceAfterConfirming(Offer offer)
    {
        var total = Money.Zero(offer.Currency);
        foreach (var item in _items)
        {
            if ((offer.PriceOf(item.Id) ?? item.PriceAgreement.Price) is { } price)
                total += price;
        }

        return total;
    }

    public async Task<IReadOnlyList<StateChanged>> Place(DateTime now, ExchangeRateProvider exchangeRates)
    {
        if (IsPlaced)
            return [];
        if (_items.Count == 0)
            throw new DomainError("An order without products cannot be placed.");
        if (!AllItemsHaveValidPriceAgreementOn(now))
            throw new DomainError("Every product of a placed order needs a confirmed price that is still valid.");

        var exchangeRate = await exchangeRates.GetFor(PricingCurrency);
        if (AgreedTotalPrice() > MaxTotalCostIn(exchangeRate))
            throw new DomainError("The order costs more than it may.");

        return Record(new Placed(now));
    }

    private bool AllItemsHaveValidPriceAgreementOn(DateTime date) =>
        _items.All(item => item.PriceAgreement.IsValidOn(date));

    private Money AgreedTotalPrice() => _items
        .Select(item => item.PriceAgreement.Price ??
                        throw new DomainError($"The price of {item.ProductAmount} in the order is not agreed."))
        .Aggregate((total, price) => total + price);

    private Money MaxTotalCostIn(ExchangeRate exchangeRate) =>
        MaxTotalCost.Currency == exchangeRate.Currency
            ? MaxTotalCost
            : exchangeRate.ConvertFromZlotys(MaxTotalCost);

    public Task<Offer> CalculateOffer(
        ClientId clientId,
        SalesChannel salesChannel,
        Currency currency,
        CalculatePrices calculatePrices) =>
        calculatePrices.For(clientId, salesChannel, ProductAmounts, currency);
}
