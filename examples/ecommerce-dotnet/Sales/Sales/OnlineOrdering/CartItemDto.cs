using FluentValidation;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
public readonly record struct CartItemDto(ProductId ProductId, int Amount)
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<CartItemDto>
    {
        public Validator() => RuleFor(item => item.ProductId).NotEmpty();
    }
}
