using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PriceCart(
    ClientId ClientId,
    Currency Currency,
    IReadOnlyList<CartItemDto> CartItems) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PriceCart>
    {
        public Validator()
        {
            RuleFor(command => command.ClientId).NotEmpty();
            RuleFor(command => command.CartItems).NotNull();
            RuleForEach(command => command.CartItems).SetValidator(new CartItemDto.Validator());
        }
    }
}
