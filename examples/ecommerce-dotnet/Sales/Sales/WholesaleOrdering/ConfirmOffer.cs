using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;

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
            RuleForEach(command => command.Quotes).NotNull().SetValidator(new QuoteDto.Validator());
        }
    }
}
