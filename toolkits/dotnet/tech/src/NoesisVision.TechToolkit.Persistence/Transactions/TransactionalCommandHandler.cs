using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>Commits when the handler completes, rolls back when it throws.</summary>
[TechnicalService]
public sealed class TransactionalCommandHandler<TCommand>(CommandHandler<TCommand> inner, UnitOfWork unitOfWork)
    : CommandHandler<TCommand>
    where TCommand : Command
{
    public Task Handle(TCommand command) =>
        unitOfWork.Execute(() => inner.Handle(command));
}

/// <inheritdoc cref="TransactionalCommandHandler{TCommand}"/>
[TechnicalService]
public sealed class TransactionalCommandHandler<TCommand, TResult>(
    CommandHandler<TCommand, TResult> inner,
    UnitOfWork unitOfWork)
    : CommandHandler<TCommand, TResult>
    where TCommand : Command
{
    public Task<TResult> Handle(TCommand command) =>
        unitOfWork.Execute(() => inner.Handle(command));
}
