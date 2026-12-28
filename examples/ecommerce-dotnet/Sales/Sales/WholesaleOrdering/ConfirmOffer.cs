using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct ConfirmOffer(
    OrderId OrderId,
    Currency Currency,
    IReadOnlyList<QuoteDto> Quotes) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<ConfirmOffer>
    {
        public Validator()
        {
            RuleFor(command => command.OrderId).NotEmpty();
            RuleFor(command => command.Quotes).NotNull();
            RuleForEach(command => command.Quotes).SetValidator(new QuoteDto.Validator());
        }
    }
}
