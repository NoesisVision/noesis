using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// Something that cannot happen when all code and all data are correct, e.g. the prices of one order have different
/// currencies. The cause is not known here: wrong data that was stored earlier, or a mistake in the code. Data that is
/// wrong when it is read is a <see cref="CorruptedDataError"/>, and a certain mistake in the code is a
/// <see cref="DesignError"/>.
/// </summary>
[ValueObject]
public class ImpossibleStateError(string message) : Exception(message);
