using FluentValidation;
using FluentValidation.Results;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

/// <summary>An order as the customer places it.</summary>
/// <param name="CustomerId">Who places the order.</param>
/// <param name="Lines">What the customer orders.</param>
public readonly record struct PlaceOrder(CustomerId CustomerId, IReadOnlyList<OrderLine> Lines) : Command
{
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator()
        {
            RuleFor(order => order.CustomerId).NotEmpty();
            RuleFor(order => order.Lines).NotEmpty();
            RuleForEach(order => order.Lines).SetValidator(new OrderLine.Validator());
            RuleFor(order => order).Custom(InOneCurrency).When(order => order.Lines is { Count: > 0 });
        }

        private static void InOneCurrency(PlaceOrder order, ValidationContext<PlaceOrder> context)
        {
            foreach (var (index, line) in order.Lines.Index())
                if (line.Currency != order.Lines[0].Currency)
                    context.AddFailure(new ValidationFailure($"Lines[{index}].Currency", "All lines must use the same currency.")
                    {
                        ErrorCode = "mixed-currencies"
                    });
        }
    }
}
