using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
internal sealed record ConfirmOffer(
    OrderId OrderId,
    Currency Currency,
    ImmutableArray<QuoteDto> Quotes) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<ConfirmOffer>
    {
        public Validator()
        {
            RuleFor(command => command.OrderId).NotEmpty();
            RuleFor(command => command.Quotes).MaximumCount(InputLimits.Products).DependentRules(() =>
                RuleForEach(command => command.Quotes).NotNull().SetValidator(new QuoteDto.Validator()));
        }
    }
}
