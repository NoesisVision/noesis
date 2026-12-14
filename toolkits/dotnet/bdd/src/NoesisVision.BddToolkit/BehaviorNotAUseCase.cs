namespace NoesisVision.BddToolkit;

/// <summary>A behavior declared with <see cref="Bdd.Behavior(Delegate)"/> that is not a use case of an application service.</summary>
public sealed class BehaviorNotAUseCase(string message) : Exception(message);
