using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// The domain says no, and the system is healthy: an <see cref="InvalidValueError"/> or an
/// <see cref="OperationRefusedError"/>. The client sees only the <see cref="Code"/>. The message is for the log, so it may
/// say what the client must not know.
/// </summary>
[ValueObject]
public abstract class DomainError : Exception
{
    /// <summary>
    /// The reason as clients know it, e.g. <c>out-of-stock</c>. It is a part of the API, so it does not come from the
    /// name of the type, which can change.
    /// </summary>
    public string Code { get; }

    private protected DomainError(string message, string code) : base(message) => Code = code;
}
