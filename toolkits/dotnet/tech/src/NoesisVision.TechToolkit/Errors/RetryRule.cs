namespace NoesisVision.TechToolkit.Errors;

/// <summary>Tells whether to repeat work that failed with this exception. <see cref="Retry.Unknown"/> for one that it does not know.</summary>
public delegate Retry RetryRule(Exception exception);
