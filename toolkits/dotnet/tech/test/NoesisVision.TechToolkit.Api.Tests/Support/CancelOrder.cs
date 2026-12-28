using FluentValidation;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public sealed record CancelOrder(Guid OrderId, string Reason) : Command
{
    public sealed class Validator : AbstractValidator<CancelOrder>
    {
        public Validator() => RuleFor(cancel => cancel.Reason).NotEmpty().MaximumLength(20);
    }
}
