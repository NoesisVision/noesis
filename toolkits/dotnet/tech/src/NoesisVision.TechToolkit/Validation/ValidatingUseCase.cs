using FluentValidation;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>
/// Runs every <see cref="IValidator{T}"/> of the input before the use case, and throws
/// <see cref="InputValidationException"/> with all their failures. Put it outside the transactional decorator, so that a
/// refused input opens no connection.
/// </summary>
[TechnicalService]
public sealed class ValidatingUseCase<TInput, TOutput>(
    UseCase<TInput, TOutput> inner,
    IEnumerable<IValidator<TInput>> validators)
    : UseCaseDecorator<TInput, TOutput>
{
    public Task<TOutput> Run(TInput input)
    {
        Inputs.ValidateOrThrow(validators, input);
        return inner(input);
    }
}
