using System.Collections.Generic;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[TechnicalService]
internal static class Chain
{
    public static List<InvocationExpressionSyntax> From(InvocationExpressionSyntax first)
    {
        var links = new List<InvocationExpressionSyntax> { first };
        var current = first;
        while (current.Parent is MemberAccessExpressionSyntax access && access.Expression == current
               && access.Parent is InvocationExpressionSyntax next && next.Expression == access)
        {
            links.Add(next);
            current = next;
        }

        return links;
    }

    public static InvocationExpressionSyntax? Innermost(ExpressionSyntax expression)
    {
        var current = Unwrapped(expression) as InvocationExpressionSyntax;
        while (current?.Expression is MemberAccessExpressionSyntax { Expression: InvocationExpressionSyntax inner })
            current = inner;
        return current;
    }

    public static SyntaxNode Outermost(ExpressionSyntax top)
    {
        SyntaxNode node = top;
        while (node.Parent is ParenthesizedExpressionSyntax or CastExpressionSyntax) node = node.Parent;
        return node;
    }

    public static SyntaxNode NameOf(InvocationExpressionSyntax link) =>
        link.Expression is MemberAccessExpressionSyntax access ? access.Name : link.Expression;

    private static ExpressionSyntax Unwrapped(ExpressionSyntax expression) => expression switch
    {
        ParenthesizedExpressionSyntax parenthesized => Unwrapped(parenthesized.Expression),
        CastExpressionSyntax cast => Unwrapped(cast.Expression),
        _ => expression,
    };
}
