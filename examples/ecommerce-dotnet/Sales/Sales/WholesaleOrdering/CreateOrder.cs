using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct CreateOrder(ClientId ClientId) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<CreateOrder>
    {
        public Validator() => RuleFor(command => command.ClientId).NotEmpty();
    }
}
