using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Named sample data, so scenarios say "ten boxes of paper" and not a list of constructor calls.</summary>
public static class Sample
{
    public static readonly DateTime Today = new(2026, 12, 10);
    public static readonly ProductId Paper = ProductId.New();
    public static readonly ProductAmount TenBoxesOfPaper = ProductAmount.Of(Paper, 10, AmountUnit.Box);
    public static readonly Offer StandardOffer = OfferFor(TenBoxesOfPaper, 1000);
    public static readonly Offer BetterOffer = OfferFor(TenBoxesOfPaper, 900);

    public static Offer OfferFor(ProductAmount productAmount, decimal totalPrice) =>
        Offer.FromQuotes(Currency.PLN, new Quote(productAmount, new Money(totalPrice, Currency.PLN)));

    public static Order OrderWith(params ProductAmount[] productAmounts)
    {
        var order = new Order.Factory(new NoRiskLimits()).NewWith(new Money(10_000, Currency.PLN));
        foreach (var productAmount in productAmounts) order.Add(productAmount);
        return order;
    }
}
