namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// A behavior of an application service. The static method that returns it takes its dependencies as parameters.
/// </summary>
public delegate Task<TOutput> UseCase<in TInput, TOutput>(TInput input);
