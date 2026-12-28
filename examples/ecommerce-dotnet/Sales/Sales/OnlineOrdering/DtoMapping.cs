using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
public static class DtoMapping
{
    public static ProductAmount ToDomainModel(this CartItemDto cartItemDto) =>
        ProductAmount.Of(cartItemDto.ProductId, cartItemDto.Amount, AmountUnit.Unit);

    public static Quote ToDomainModel(this QuoteDto quoteDto) => new(
        ProductAmount.Of(quoteDto.ProductId, quoteDto.Amount, AmountUnit.Unit),
        quoteDto.Price);

    public static QuoteDto ToDto(this Quote quote) => new(
        quote.ProductAmount.ProductId,
        quote.ProductAmount.Amount.Value,
        quote.Price);
}
