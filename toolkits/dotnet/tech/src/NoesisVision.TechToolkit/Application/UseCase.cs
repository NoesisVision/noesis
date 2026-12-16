namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// A behavior of an application service: a use case that an endpoint or a test runs, with a
/// command or a query as its input. The static method of the service that returns it takes the
/// dependencies of the behavior, so the DI container creates them only for this behavior.
/// One input type belongs to one use case: the input type is how the container finds it.
/// </summary>
public delegate Task<TOutput> UseCase<in TInput, TOutput>(TInput input);
