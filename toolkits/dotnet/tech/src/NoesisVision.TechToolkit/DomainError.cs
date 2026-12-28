using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A broken business rule. The client sees its message and decides by its <see cref="Code"/>. A rule that clients react
/// to has a subclass with a code of its own.
/// </summary>
[ValueObject]
public class DomainError(string message, string code = DomainError.GeneralCode) : Exception(message)
{
    /// <summary>The code of a rule that clients do not tell apart from other rules.</summary>
    public const string GeneralCode = "domain-error";

    /// <summary>
    /// The rule as clients know it, e.g. <c>out-of-stock</c>. It is a part of the API, so it does not come from the name
    /// of the type, which can change.
    /// </summary>
    public string Code { get; } = code;
}
