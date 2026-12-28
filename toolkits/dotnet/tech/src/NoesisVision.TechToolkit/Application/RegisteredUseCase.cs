using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>A use case that <c>AddBehaviorsOf</c> registered, for <c>VerifyUseCases</c> to find.</summary>
[TechnicalService]
internal sealed record RegisteredUseCase(Type UseCase);
