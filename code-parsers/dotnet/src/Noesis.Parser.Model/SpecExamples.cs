namespace Noesis.Parser.Model;

/// <summary>The rows of a theory: the names of the test method's parameters, and each row's values as text.</summary>
public sealed record SpecExamples(IReadOnlyList<string> Header, IReadOnlyList<IReadOnlyList<string>> Rows);
