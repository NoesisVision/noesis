using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
internal static class DtoExtensions
{
    internal static Quote ToDomainModel(this QuoteDto quoteDto) => new(
        ProductAmount.Of(quoteDto.ProductId, quoteDto.Amount, quoteDto.Unit),
        quoteDto.Price);

    internal static QuoteDto ToDto(this Quote quote) => new(
        quote.ProductAmount.ProductId,
        quote.ProductAmount.Amount.Value,
        quote.ProductAmount.Amount.Unit,
        quote.Price);

    internal static OrderDetails ToDto(this AllOrderDetails details) => new(
        details.Id,
        details.ClientId,
        details.IsPlaced,
        [.. details.Items.Select(item => item.ToDto())]);

    private static OrderItemDto ToDto(this OrderItemDetails item) => new(
        item.ProductAmount.ProductId,
        item.ProductAmount.Amount.Value,
        item.ProductAmount.Amount.Unit,
        item.PriceAgreement.Price);
}
