using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// Stored data that breaks a rule the domain never lets it break, so it was not written through
/// the domain.
/// </summary>
[ValueObject]
public class CorruptedDataError : Exception;
