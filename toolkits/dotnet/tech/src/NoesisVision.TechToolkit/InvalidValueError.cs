using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A value is never valid, whatever the state of the system, e.g. an empty id or an amount below zero. A value object
/// throws it. When the value is allowed but not now, it is an <see cref="OperationRefusedError"/>.
/// </summary>
[ValueObject]
public class InvalidValueError(string message, string code) : DomainError(message, code);
