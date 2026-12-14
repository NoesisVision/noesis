using System.Globalization;
using Microsoft.CodeAnalysis;
using Noesis.Parser.Model;

namespace Noesis.Parser.CSharp.Specs;

/// <summary>
/// What a scenario's test method is to xunit: whether it is a test at all, and its examples, the
/// <c>[InlineData]</c> rows of a theory under the names of the method's parameters. A theory with
/// another source of data has none, and a reason why.
/// </summary>
internal static class XunitTests
{
    private const string Fact = "Xunit.FactAttribute";
    private const string Theory = "Xunit.TheoryAttribute";
    private const string InlineData = "Xunit.InlineDataAttribute";
    private const string DataAttributeOfV3 = "Xunit.v3.IDataAttribute";
    private const string DataAttributeOfV2 = "Xunit.Sdk.DataAttribute";

    /// <summary>A fact or a theory: a <c>[Theory]</c> is a <c>[Fact]</c>.</summary>
    public static bool IsTest(IMethodSymbol method) =>
        method.GetAttributes().Any(attribute => IsOrDerivesFrom(attribute.AttributeClass, Fact));

    public static SpecExamples? ExamplesOf(IMethodSymbol method, out string? problem)
    {
        problem = null;
        var attributes = method.GetAttributes();
        if (!attributes.Any(attribute => IsOrDerivesFrom(attribute.AttributeClass, Theory))) return null;

        var data = attributes.Where(attribute => IsDataAttribute(attribute.AttributeClass)).ToArray();
        if (data.Any(attribute => attribute.AttributeClass?.ToDisplayString() != InlineData))
        {
            problem = $"The theory {method.Name} has a data source other than [InlineData], so its examples are not read.";
            return null;
        }

        return new SpecExamples(
            method.Parameters.Select(parameter => parameter.Name).ToArray(),
            data.Select(Row).ToArray());
    }

    /// <summary>The values of a row; <c>[InlineData(null)]</c> is one null value, as xunit runs it.</summary>
    private static IReadOnlyList<string> Row(AttributeData inlineData) => inlineData.ConstructorArguments switch
    {
        [{ Kind: TypedConstantKind.Array, IsNull: true }] => ["null"],
        [{ Kind: TypedConstantKind.Array } values] => values.Values.Select(Text).ToArray(),
        var arguments => arguments.Select(Text).ToArray(),
    };

    private static string Text(TypedConstant constant) => constant switch
    {
        { IsNull: true } => "null",
        { Kind: TypedConstantKind.Array } => "[" + string.Join(", ", constant.Values.Select(Text)) + "]",
        { Kind: TypedConstantKind.Enum, Type: { } type } =>
            type.GetMembers().OfType<IFieldSymbol>().FirstOrDefault(member => Equals(member.ConstantValue, constant.Value))?.Name
            ?? Convert.ToString(constant.Value, CultureInfo.InvariantCulture) ?? "",
        { Kind: TypedConstantKind.Type, Value: ITypeSymbol type } => type.ToDisplayString(SymbolDisplayFormat.MinimallyQualifiedFormat),
        { Value: bool flag } => flag ? "true" : "false",
        { Value: IFormattable formattable } => formattable.ToString(null, CultureInfo.InvariantCulture),
        _ => constant.Value?.ToString() ?? "",
    };

    private static bool IsDataAttribute(INamedTypeSymbol? type) =>
        type is not null && (type.AllInterfaces.Any(each => each.ToDisplayString() == DataAttributeOfV3) || IsOrDerivesFrom(type, DataAttributeOfV2));

    private static bool IsOrDerivesFrom(INamedTypeSymbol? type, string fullName)
    {
        for (var current = type; current is not null; current = current.BaseType)
            if (current.ToDisplayString() == fullName) return true;
        return false;
    }
}
