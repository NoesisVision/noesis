using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
internal sealed record PriceCart(
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<CartItemDto> CartItems) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PriceCart>
    {
        public Validator()
        {
            RuleFor(command => command.ClientId).NotEmpty();
            RuleFor(command => command.CartItems).MaximumCount(InputLimits.Products).DependentRules(() =>
                RuleForEach(command => command.CartItems).NotNull().SetValidator(new CartItemDto.Validator()));
        }
    }
}
