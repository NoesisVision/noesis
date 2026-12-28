using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A <see cref="DomainError"/> that the client cannot fix, or cannot be told how to, e.g. when the stored data is wrong.
/// Someone on the side of the application has to look at it, so it is logged as a warning.
/// </summary>
[ValueObject]
public class UnfixableDomainError(string message, string code) : DomainError(message, code);
