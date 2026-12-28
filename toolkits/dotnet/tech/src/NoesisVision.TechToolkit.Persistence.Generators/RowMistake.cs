using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

/// <summary>A mistake in a row type and its place. It holds no syntax, which would keep an old compilation in memory.</summary>
[ValueObject]
internal record struct RowMistake(string Text, string Path, TextSpan Span, LinePositionSpan Lines)
{
    public RowMistake(string text, SyntaxToken place)
        : this(text, place.SyntaxTree!.FilePath, place.Span, place.GetLocation().GetLineSpan().Span) { }

    public readonly Location Location => Location.Create(Path, Span, Lines);
}
