using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
public readonly record struct QuoteDto(
    ProductId ProductId,
    int Amount,
    Money Price)
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<QuoteDto>
    {
        public Validator() => RuleFor(quote => quote.ProductId).NotEmpty();
    }
}
