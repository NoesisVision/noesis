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
    private DateTime? PlacedOn { get; set; }
    private bool IsPlaced => PlacedOn is not null;
    private readonly List<Item> _items = [];
    private IEnumerable<ProductAmount> ProductAmounts => _items.Select(item => item.ProductAmount);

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

    public async Task<IReadOnlyList<StateChanged>> Add(ProductAmount productAmount, ClientId clientId,
        SalesChannel salesChannel, CalculatePrices calculatePrices, ExchangeRateProvider exchangeRates)
    {
        if (IsPlaced)
            throw new DomainError();
        var currency = CurrencyOfAgreedPrices;
        var currentPrices = await calculatePrices.For(clientId, salesChannel, ProductAmounts.Append(productAmount), currency);
        var exchangeRate = await exchangeRates.GetFor(currency);
        if (TotalPriceAfterAdding(productAmount, currentPrices) > MaxTotalCostIn(exchangeRate))
            throw new DomainError();
        if (!TryGetItem(productAmount.ProductUnit, out var item))
            return Record(new ProductAdded(productAmount));

        return item.PriceAgreement is not NoAgreement
            ? Record(new ProductAmountIncreased(productAmount), new PriceAgreementSet(item.Id, new NoAgreement()))
            : Record(new ProductAmountIncreased(productAmount));
    }

    private Money TotalPriceAfterAdding(ProductAmount productAmount, Offer currentPrices) => currentPrices.Quotes
        .Select(quote => quote.ProductAmount.ProductUnit != productAmount.ProductUnit &&
                         TryGetItem(quote.ProductAmount.ProductUnit, out var item)
            ? item.PriceAgreement.Price ?? quote.Price
            : quote.Price)
        .Aggregate(Money.Zero(currentPrices.Currency), (total, price) => total + price);

    public IReadOnlyList<StateChanged> ConfirmPrices(Offer offer, ExchangeRate exchangeRate, PriceChangesPolicy priceChangesPolicy,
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

        return Record([
            .. from item in _items
               join quote in newQuotes on item.Id equals quote.ProductAmount.ProductUnit
               select (StateChanged)new PriceAgreementSet(item.Id, new TemporaryAgreement(quote.Price, agreementExpiresOn))]);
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

    private Currency CurrencyOfAgreedPrices =>
        _items.Select(item => item.PriceAgreement.Price?.Currency).FirstOrDefault(currency => currency is not null)
        ?? MaxTotalCost.Currency;

    public async Task<IReadOnlyList<StateChanged>> Place(DateTime now, ExchangeRateProvider exchangeRates)
    {
        if (IsPlaced) return [];
        if (_items.Count == 0) throw new DomainError();
        if (!AllItemsHaveValidPriceAgreementOn(now)) throw new DomainError();
        var exchangeRate = await exchangeRates.GetFor(CurrencyOfAgreedPrices);
        if (AgreedTotalPrice() > MaxTotalCostIn(exchangeRate)) throw new DomainError();
        return Record(new Placed(now));
    }

    /// <summary>When the order was placed, or null while it is not placed.</summary>
    public DateTime? PlacingTime() => PlacedOn;

    public Task<Offer> CalculateOffer(ClientId clientId, SalesChannel salesChannel, Currency currency,
        CalculatePrices calculatePrices) =>
        calculatePrices.For(clientId, salesChannel, ProductAmounts, currency);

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
}
