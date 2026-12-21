using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>Commits when the use case completes, rolls back when it throws.</summary>
[TechnicalService]
public sealed class TransactionalUseCase<TInput, TOutput>(UseCase<TInput, TOutput> inner, UnitOfWork unitOfWork)
    : UseCaseDecorator<TInput, TOutput>
{
    public Task<TOutput> Run(TInput input) =>
        unitOfWork.Execute(() => inner(input));
}
