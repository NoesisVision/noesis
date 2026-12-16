using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
internal static class DtoExtensions
{
    internal static Quote ToDomainModel(this QuoteDto quoteDto) => new Quote(
        ProductAmount.Of(
            new ProductId(quoteDto.ProductId),
            quoteDto.Amount,
            quoteDto.UnitCode.ToDomainModel<AmountUnit>()),
        new Money(
            quoteDto.Price, 
            quoteDto.CurrencyCode.ToDomainModel<Currency>()));

    internal static QuoteDto ToDto(this Quote quote) => new(
        quote.ProductAmount.ProductId.Value,
        quote.ProductAmount.Amount.Value,
        quote.ProductAmount.Amount.Unit.ToString(),
        quote.Price.Value,
        quote.Price.Currency.ToString()); 
}