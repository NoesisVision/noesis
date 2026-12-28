using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
internal sealed record CreateOrder(ClientId ClientId) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<CreateOrder>
    {
        public Validator() => RuleFor(command => command.ClientId).NotEmpty();
    }
}
