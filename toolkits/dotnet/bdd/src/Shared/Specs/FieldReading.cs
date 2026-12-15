using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// What the reader found for a field a spec names: whether its declaration is in the source, and
/// the call of the toolkit's factory that initializes it, with its mark and the semantic model
/// to read it with. The mark is none when no factory of the toolkit initializes the field.
/// </summary>
[ValueObject]
internal sealed class FieldReading(bool inSource, GrammarMark mark, InvocationExpressionSyntax? declares, SemanticModel? model)
{
    public static readonly FieldReading OutsideSource = new(false, GrammarMark.None, null, null);

    public static readonly FieldReading NotDeclared = new(true, GrammarMark.None, null, null);

    public bool InSource { get; } = inSource;

    public GrammarMark Mark { get; } = mark;

    public InvocationExpressionSyntax? Declares { get; } = declares;

    public SemanticModel? Model { get; } = model;
}
