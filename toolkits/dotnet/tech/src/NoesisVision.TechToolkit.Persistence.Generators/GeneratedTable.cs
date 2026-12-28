using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

/// <summary>Compared by value, so that an edit that does not change a row type generates nothing again.</summary>
[ValueObject]
internal record struct GeneratedTable(string FileName = "", string? Source = null, RowMistake? Mistake = null);
