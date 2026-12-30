using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// The domain does not allow an operation in the current state, e.g. a change of an order that is already placed. This
/// can happen when all code and all data are correct. Otherwise it is an <see cref="ImpossibleStateError"/>.
/// </summary>
[ValueObject]
public class OperationRefusedError(string message, string code) : DomainError(message, code);
