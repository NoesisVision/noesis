using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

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
