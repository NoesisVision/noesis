using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.TechnicalStuff;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
public static class DtoMapping
{
    public static ProductAmount ToDomainModel(this CartItemDto cartItemDto) => ProductAmount.Of(
        new ProductId(cartItemDto.ProductId),
        cartItemDto.Amount,
        AmountUnit.Unit);

    public static Quote ToDomainModel(this QuoteDto quoteDto) => new Quote(
        ProductAmount.Of(
            new ProductId(quoteDto.ProductId),
            quoteDto.Amount,
            AmountUnit.Unit),
        new Money(
            quoteDto.Price,
            quoteDto.CurrencyCode.ToDomainModel<Currency>()));

    public static QuoteDto ToDto(this Quote quote) => new(
        quote.ProductAmount.ProductId.Value,
        quote.ProductAmount.Amount.Value,
        quote.Price.Value,
        quote.Price.Currency.ToString());
}
