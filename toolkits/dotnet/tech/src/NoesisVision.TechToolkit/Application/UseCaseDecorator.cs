using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Wraps a use case, which it takes in its constructor. Add it with <see cref="DI.DecorateUseCasesOutermostFirst"/>.
/// </summary>
[TechnicalService]
public interface UseCaseDecorator<TInput, TOutput>
{
    Task<TOutput> Run(TInput input);
}
