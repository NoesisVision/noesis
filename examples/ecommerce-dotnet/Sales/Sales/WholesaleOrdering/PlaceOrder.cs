using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
internal sealed record PlaceOrder(OrderId OrderId) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator() => RuleFor(command => command.OrderId).NotEmpty();
    }
}
