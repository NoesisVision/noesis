using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PlaceOrder(
    ClientId ClientId,
    Currency Currency,
    IReadOnlyList<QuoteDto> Quotes,
    InvoicingDetails InvoicingDetails)
    : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator()
        {
            RuleFor(command => command.ClientId).NotEmpty();
            RuleFor(command => command.Quotes).NotNull();
            RuleForEach(command => command.Quotes).SetValidator(new QuoteDto.Validator());
            RuleFor(command => command.InvoicingDetails.TaxId).NotEmpty();
            RuleFor(command => command.InvoicingDetails.Name).NotEmpty().NoControlCharacters();
        }
    }
}
