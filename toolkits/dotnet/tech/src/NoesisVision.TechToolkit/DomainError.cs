using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A refusal of the domain: a rule of the business that the requested change would break.
/// An endpoint answers it with 422 through
/// <see cref="Application.UseCaseEndpoints.Refusing{TRefusal}"/>, and its message, when it has
/// one, reaches the client.
/// </summary>
[ValueObject]
public class DomainError : Exception
{
    public DomainError() { }
    public DomainError(string message) : base(message) { }
}
