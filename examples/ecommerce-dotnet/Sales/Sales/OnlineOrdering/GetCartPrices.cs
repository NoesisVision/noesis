using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Query]
internal sealed record GetCartPrices(
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<CartItemDto> CartItems) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetCartPrices>
    {
        public Validator()
        {
            RuleFor(query => query.ClientId).NotEmpty();
            RuleFor(query => query.CartItems).MaximumCount(InputLimits.Products).DependentRules(() =>
                RuleForEach(query => query.CartItems).NotNull().SetValidator(new CartItemDto.Validator()));
        }
    }
}
