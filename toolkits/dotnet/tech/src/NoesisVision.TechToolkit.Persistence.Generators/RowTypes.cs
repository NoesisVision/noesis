using System.Collections.Generic;
using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

[TechnicalService]
internal static class RowTypes
{
    private static readonly HashSet<string> TakenNames = ["Table", "Columns", "Parameters", "Row", "Unnest", "All", "As"];

    public static string? MistakeIn(INamedTypeSymbol row)
    {
        if (!row.IsRecord || ColumnsOf(row).IsEmpty)
            return $"{row.Name} is not a record with a primary constructor, whose parameters are the columns of the table.";
        if (TypesAround(row).Append(row).FirstOrDefault(type => !IsPartial(type)) is { } type)
            return $"{type.Name} is not partial, so its table cannot be added to {row.Name}.";
        if (TypesAround(row).Append(row).FirstOrDefault(type => type.IsFileLocal) is { } local)
            return $"{local.Name} is local to its file, so its table cannot be added to it.";
        if (ColumnsOf(row).FirstOrDefault(column => TakenNames.Contains(column.Name)) is { } taken)
            return $"{row.Name} has a parameter {taken.Name}, which is the name of a member of the generated table. Write the table class by hand.";

        return null;
    }

    public static ImmutableArray<IParameterSymbol> ColumnsOf(INamedTypeSymbol row) => row.InstanceConstructors
        .Where(constructor => constructor.DeclaringSyntaxReferences.Any(reference => reference.GetSyntax() is RecordDeclarationSyntax))
        .Select(constructor => constructor.Parameters)
        .DefaultIfEmpty([])
        .First();

    /// <summary>From the outermost one.</summary>
    public static IEnumerable<INamedTypeSymbol> TypesAround(INamedTypeSymbol type) =>
        type.ContainingType is { } outer ? TypesAround(outer).Append(outer) : [];

    private static bool IsPartial(INamedTypeSymbol type) => type.DeclaringSyntaxReferences.Any(reference =>
        reference.GetSyntax() is TypeDeclarationSyntax declaration && declaration.Modifiers.Any(SyntaxKind.PartialKeyword));
}
