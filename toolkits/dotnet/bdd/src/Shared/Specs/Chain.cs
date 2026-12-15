using System.Collections.Generic;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>A fluent chain of calls, <c>Bdd.Rule(kind).For(behavior)</c>, read from its syntax.</summary>
[TechnicalService]
internal static class Chain
{
    /// <summary>The call and every call chained on it, in order.</summary>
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

    /// <summary>The first call of the chain an expression ends, or null when the expression is no call.</summary>
    public static InvocationExpressionSyntax? Innermost(ExpressionSyntax expression)
    {
        var current = Unwrapped(expression) as InvocationExpressionSyntax;
        while (current?.Expression is MemberAccessExpressionSyntax { Expression: InvocationExpressionSyntax inner })
            current = inner;
        return current;
    }

    /// <summary>The outermost node that is still the value of the chain: parentheses and casts around it.</summary>
    public static SyntaxNode Outermost(ExpressionSyntax top)
    {
        SyntaxNode node = top;
        while (node.Parent is ParenthesizedExpressionSyntax or CastExpressionSyntax) node = node.Parent;
        return node;
    }

    /// <summary>The name of the called method, where the location of a step starts.</summary>
    public static SyntaxNode NameOf(InvocationExpressionSyntax link) =>
        link.Expression is MemberAccessExpressionSyntax access ? access.Name : link.Expression;

    private static ExpressionSyntax Unwrapped(ExpressionSyntax expression) => expression switch
    {
        ParenthesizedExpressionSyntax parenthesized => Unwrapped(parenthesized.Expression),
        CastExpressionSyntax cast => Unwrapped(cast.Expression),
        _ => expression,
    };
}
