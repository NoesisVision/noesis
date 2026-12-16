using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Operations;
using Noesis.Parser.CSharp.Mapping;

namespace Noesis.Parser.CSharp.Declarations;

internal static class CapturedParameters
{
    public static IReadOnlySet<IParameterSymbol> Of(IMethodSymbol primaryConstructor, ParseContext context, CancellationToken cancellationToken)
    {
        var captured = new HashSet<IParameterSymbol>(SymbolEqualityComparer.Default);
        if (primaryConstructor.Parameters.IsEmpty) return captured;
        var names = primaryConstructor.Parameters.Select(parameter => parameter.Name).ToHashSet(StringComparer.Ordinal);
        foreach (var type in DeclarationsOf(primaryConstructor.ContainingType, cancellationToken))
        {
            var model = context.SemanticModelOf(type.SyntaxTree);
            foreach (var identifier in IdentifiersNamed(names, type))
                if (ParameterUsedBy(identifier, model, cancellationToken) is { } parameter && SymbolEqualityComparer.Default.Equals(parameter.ContainingSymbol, primaryConstructor))
                    captured.Add(parameter);
        }
        return captured;
    }

    private static IEnumerable<TypeDeclarationSyntax> DeclarationsOf(INamedTypeSymbol type, CancellationToken cancellationToken) =>
        type.DeclaringSyntaxReferences.Select(reference => reference.GetSyntax(cancellationToken)).OfType<TypeDeclarationSyntax>();

    private static IEnumerable<IdentifierNameSyntax> IdentifiersNamed(IReadOnlySet<string> names, TypeDeclarationSyntax type) =>
        type.Members.SelectMany(CapturingBodies)
            .SelectMany(body => body.DescendantNodesAndSelf())
            .OfType<IdentifierNameSyntax>()
            .Where(identifier => names.Contains(identifier.Identifier.ValueText));

    private static IParameterSymbol? ParameterUsedBy(IdentifierNameSyntax identifier, SemanticModel model, CancellationToken cancellationToken)
    {
        if (model.GetOperation(identifier, cancellationToken) is not IParameterReferenceOperation reference) return null;
        return IsInsideNameOf(reference) ? null : reference.Parameter;
    }

    private static bool IsInsideNameOf(IOperation operation)
    {
        for (var parent = operation.Parent; parent is not null; parent = parent.Parent)
            if (parent is INameOfOperation) return true;
        return false;
    }

    private static IEnumerable<SyntaxNode> CapturingBodies(MemberDeclarationSyntax member)
    {
        if (member.Modifiers.Any(SyntaxKind.StaticKeyword) || member is ConstructorDeclarationSyntax) return [];
        IEnumerable<SyntaxNode?> bodies = member switch
        {
            BaseMethodDeclarationSyntax method => [method.Body, method.ExpressionBody],
            PropertyDeclarationSyntax property => [property.AccessorList, property.ExpressionBody],
            IndexerDeclarationSyntax indexer => [indexer.AccessorList, indexer.ExpressionBody],
            EventDeclarationSyntax @event => [@event.AccessorList],
            _ => [],
        };
        return bodies.OfType<SyntaxNode>();
    }
}
