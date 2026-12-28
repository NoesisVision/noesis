using FluentValidation;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
internal sealed record CartItemDto(ProductId ProductId, int Amount)
{
    public ProductAmount ToProductAmount() => ProductAmount.Of(ProductId, Amount, AmountUnit.Unit);

    [TechnicalService]
    public sealed class Validator : AbstractValidator<CartItemDto>
    {
        public Validator() => RuleFor(item => item.ProductId).NotEmpty();
    }
}
