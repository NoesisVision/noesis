using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Named sample data, so scenarios say "ten boxes of paper" and not a list of constructor calls.</summary>
public static class Sample
{
    public static readonly DateTime Today = new(2026, 12, 10);
    public static readonly DateTime Tomorrow = Today.AddDays(1);
    public static readonly ProductId Paper = ProductId.New();
    public static readonly ProductId Pens = ProductId.New();
    public static readonly ProductAmount TenBoxesOfPaper = Boxes(Paper, 10);
    public static readonly ProductAmount FiveBoxesOfPens = Boxes(Pens, 5);
    public static readonly Offer StandardOffer = OfferFor(TenBoxesOfPaper, 1000);
    public static readonly Offer BetterOffer = OfferFor(TenBoxesOfPaper, 900);
    public static readonly Offer PaperAndPensOffer = OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 250));
    public static readonly InvoicingDetails Invoicing = new("PL1234567890", "Paper Lovers Ltd.");

    public static ProductAmount Boxes(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Box);
    public static ProductAmount Pallets(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Pallet);
    public static ProductUnit BoxOf(ProductId product) => new(product, AmountUnit.Box);
    public static ProductUnit PalletOf(ProductId product) => new(product, AmountUnit.Pallet);

    public static readonly ExchangeRate ZlotyRate = new(Currency.PLN, 1);
    public static readonly ExchangeRate EuroRate = new(Currency.EUR, 4);

    public static Money Pln(decimal value) => new(value, Currency.PLN);
    public static Money Eur(decimal value) => new(value, Currency.EUR);

    public static Quote QuoteFor(ProductAmount productAmount, decimal totalPrice) => new(productAmount, Pln(totalPrice));

    public static Offer OfferFor(ProductAmount productAmount, decimal totalPrice) => OfferFor(QuoteFor(productAmount, totalPrice));

    public static Offer OfferFor(params Quote[] quotes) => Offer.FromQuotes(Currency.PLN, quotes);

    public static Offer EuroOfferFor(ProductAmount productAmount, decimal totalPrice) =>
        Offer.FromQuotes(Currency.EUR, new Quote(productAmount, Eur(totalPrice)));

    public static Order OrderWith(params ProductAmount[] productAmounts) => OrderUpTo(Pln(10_000), productAmounts);

    public static Order OrderUpTo(Money maxTotalCost, params ProductAmount[] productAmounts)
    {
        var order = new Order.Factory(new SampleRiskLimits()).NewWith(maxTotalCost);
        foreach (var productAmount in productAmounts) order.Add(productAmount);
        return order;
    }

    /// <summary>Adds a product for a rule in which the cost of the order does not matter.</summary>
    public static void Add(this Order order, ProductAmount productAmount) =>
        order.Add(productAmount, NoPricesFor(order, productAmount), ZlotyRate);

    /// <summary>Current prices of the products of an order after adding one, all free, for rules in which the cost does not matter.</summary>
    public static Offer NoPricesFor(Order order, ProductAmount added) =>
        OfferFor([.. order.ProductAmounts.Append(added).Select(productAmount => QuoteFor(productAmount, 0))]);

    /// <summary>Places an order priced in zlotys.</summary>
    public static void Place(this Order order, DateTime now) => order.Place(now, ZlotyRate);

    public static ProductAmount Units(ProductId product, int amount) => ProductAmount.Of(product, amount, AmountUnit.Unit);
    public static ProductUnit UnitOf(ProductId product) => new(product, AmountUnit.Unit);
}
