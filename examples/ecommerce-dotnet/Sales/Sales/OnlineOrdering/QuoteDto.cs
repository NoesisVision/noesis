using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
internal sealed record QuoteDto(
    ProductId ProductId,
    int Amount,
    Money Price)
{
    public static QuoteDto From(Quote quote) => new(
        quote.ProductAmount.ProductId,
        quote.ProductAmount.Amount.Value,
        quote.Price);

    public Quote ToQuote() => new(ProductAmount.Of(ProductId, Amount, AmountUnit.Unit), Price);

    [TechnicalService]
    public sealed class Validator : AbstractValidator<QuoteDto>
    {
        public Validator() => RuleFor(quote => quote.ProductId).NotEmpty();
    }
}
