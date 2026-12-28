using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
internal sealed record PlaceOrder(
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<QuoteDto> Quotes,
    InvoicingDetails InvoicingDetails) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator()
        {
            RuleFor(command => command.ClientId).NotEmpty();
            RuleFor(command => command.Quotes).MaximumCount(InputLimits.Products).DependentRules(() =>
                RuleForEach(command => command.Quotes).NotNull().SetValidator(new QuoteDto.Validator()));
            RuleFor(command => command.InvoicingDetails.TaxId).NotEmpty();
            RuleFor(command => command.InvoicingDetails.Name)
                .NotEmpty()
                .MaximumLength(InputLimits.NameLength)
                .NoControlCharacters();
        }
    }
}
