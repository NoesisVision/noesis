using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;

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
            RuleForEach(command => command.CartItems).NotNull().SetValidator(new CartItemDto.Validator());
        }
    }
}
