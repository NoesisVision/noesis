using FluentValidation;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>
/// Runs every <see cref="IValidator{T}"/> of the command before the handler, and throws
/// <see cref="InputValidationException"/> with all their failures. Put it outside the transactional decorator, so that a
/// refused command opens no connection.
/// </summary>
[TechnicalService]
public sealed class ValidatingCommandHandler<TCommand>(
    CommandHandler<TCommand> inner,
    IEnumerable<IValidator<TCommand>> validators)
    : CommandHandler<TCommand>
    where TCommand : Command
{
    public Task Handle(TCommand command)
    {
        Inputs.ValidateOrThrow(validators, command);
        return inner.Handle(command);
    }
}

/// <inheritdoc cref="ValidatingCommandHandler{TCommand}"/>
[TechnicalService]
public sealed class ValidatingCommandHandler<TCommand, TResult>(
    CommandHandler<TCommand, TResult> inner,
    IEnumerable<IValidator<TCommand>> validators)
    : CommandHandler<TCommand, TResult>
    where TCommand : Command
{
    public Task<TResult> Handle(TCommand command)
    {
        Inputs.ValidateOrThrow(validators, command);
        return inner.Handle(command);
    }
}
