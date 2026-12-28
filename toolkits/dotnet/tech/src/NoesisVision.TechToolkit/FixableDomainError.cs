using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A <see cref="DomainError"/> that the client can fix, by another request or by waiting, e.g. a product out of stock.
/// </summary>
[ValueObject]
public class FixableDomainError(string message, string code) : DomainError(message, code);
