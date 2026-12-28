using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
internal sealed record QuoteDto(
    ProductId ProductId,
    int Amount,
    AmountUnit Unit,
    Money Price)
{
    public static QuoteDto From(Quote quote) => new(
        quote.ProductAmount.ProductId,
        quote.ProductAmount.Amount.Value,
        quote.ProductAmount.Amount.Unit,
        quote.Price);

    public Quote ToQuote() => new(ProductAmount.Of(ProductId, Amount, Unit), Price);

    [TechnicalService]
    public sealed class Validator : AbstractValidator<QuoteDto>
    {
        public Validator() => RuleFor(quote => quote.ProductId).NotEmpty();
    }
}
