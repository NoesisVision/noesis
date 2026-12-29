using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NodaTime;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal static class Sample
{
    public static readonly Instant Today = Instant.FromUtc(2026, 12, 10, 0, 0);
    public static readonly Instant Tomorrow = Today + Duration.FromDays(1);
    public static readonly ProductId Paper = ProductId.New();
    public static readonly ProductId Pens = ProductId.New();
    public static readonly ProductAmount TenBoxesOfPaper = Boxes(Paper, 10);
    public static readonly ProductAmount FiveBoxesOfPens = Boxes(Pens, 5);
    public static readonly Offer StandardOffer = OfferFor(TenBoxesOfPaper, 1000);
    public static readonly Offer BetterOffer = OfferFor(TenBoxesOfPaper, 900);
    public static readonly Offer PaperAndPensOffer = OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 250));
    public static readonly InvoicingDetails Invoicing = new(new TaxId("PL1234567890"), "Paper Lovers Ltd.");

    public static readonly ExchangeRate ZlotyRate = new(Currency.PLN, 1);
    public static readonly ExchangeRate EuroRate = new(Currency.EUR, 4);

    public static readonly ClientId AClient = ClientId.New();

    public static readonly ExchangeRateProvider RoundExchangeRates = new SampleExchangeRates();

    public static readonly CalculatePrices FreePrices = PricesFrom(new FreePriceList(), RoundExchangeRates);

    public static ProductAmount Units(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Unit);
    public static ProductAmount Boxes(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Box);
    public static ProductAmount Pallets(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Pallet);
    public static ProductUnit UnitOf(ProductId product) => new(product, AmountUnit.Unit);
    public static ProductUnit BoxOf(ProductId product) => new(product, AmountUnit.Box);
    public static ProductUnit PalletOf(ProductId product) => new(product, AmountUnit.Pallet);

    public static Money Pln(decimal value) => new(value, Currency.PLN);
    public static Money Eur(decimal value) => new(value, Currency.EUR);

    public static Quote QuoteFor(ProductAmount productAmount, decimal totalPrice) => new(productAmount, Pln(totalPrice));

    public static Offer OfferFor(ProductAmount productAmount, decimal totalPrice) =>
        OfferFor(QuoteFor(productAmount, totalPrice));

    public static Offer OfferFor(params Quote[] quotes) => Offer.FromQuotes(Currency.PLN, quotes);

    public static Offer EuroOfferFor(ProductAmount productAmount, decimal totalPrice) =>
        Offer.FromQuotes(Currency.EUR, new Quote(productAmount, Eur(totalPrice)));

    public static CalculatePrices PricesFrom(PriceListRepository priceList, ExchangeRateProvider exchangeRates) =>
        new(priceList, new OfferModifiers(new NoDiscounts(), new SampleSpecialOffers()), exchangeRates);

    public static Order EmptyOrder() => OrderUpTo(Pln(10_000));

    public static Order OrderUpTo(Money maxTotalCost) => new Order.Factory(new SampleRiskLimits()).NewWith(maxTotalCost);

    public static Order OrderAfter(params Order.StateChanged[] stateChanges)
    {
        var id = OrderId.New();
        return Order.RestoreFrom(id, stateChanges.Prepend(new Order.Created(id, Pln(10_000))));
    }

    public static Task<IReadOnlyList<Order.StateChanged>> Add(this Order order, ProductAmount productAmount) =>
        order.Add(productAmount, AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates);

    public static Task<IReadOnlyList<Order.StateChanged>> Place(this Order order, Instant now) =>
        order.Place(now, RoundExchangeRates);

    public static Order.StateChanged PriceAgreed(ProductUnit productUnit, Money price, Instant expiresOn) =>
        new Order.PriceAgreementSet(productUnit, new Order.TemporaryAgreement(price, expiresOn));

    public static bool Are(this IReadOnlyList<Order.StateChanged> stateChanges, params Order.StateChanged[] expected) =>
        stateChanges.SequenceEqual(expected);

    public static bool WasPlaced(this Order order) =>
        order.NewStateChanges.Any(stateChange => stateChange is Order.Placed);
}
