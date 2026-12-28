using FluentValidation;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public readonly record struct OrderLine(string Sku, int Quantity, string Currency)
{
    public sealed class Validator : AbstractValidator<OrderLine>
    {
        public Validator()
        {
            RuleFor(line => line.Sku).NotEmpty().NoControlCharacters();
            RuleFor(line => line.Quantity).InclusiveBetween(1, 100);
            RuleFor(line => line.Currency).NotEmpty();
        }
    }
}
