using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A refusal of the domain: a rule of the business that the requested change would break.
/// An endpoint answers it with 422 through <see cref="UseCaseEndpoints.Refusing{TRefusal}"/>.
/// </summary>
[ValueObject]
public class DomainError : Exception;
