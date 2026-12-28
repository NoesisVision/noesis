using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct PlaceOrder(OrderId OrderId) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator() => RuleFor(command => command.OrderId).NotEmpty();
    }
}
