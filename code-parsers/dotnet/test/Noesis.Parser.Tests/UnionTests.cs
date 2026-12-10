using Noesis.Parser.Model;
using Noesis.Parser.Tests.Infrastructure;

namespace Noesis.Parser.Tests;

public class UnionTests(ParsedFixture parsed)
{
    private const string Types = "CSharpSyntax.Types.";
    private const string Unions = "CSharpSyntax.Projection.Unions.";
    private const string IUnion = "System.Runtime.CompilerServices.IUnion";

    [Theory]
    [InlineData(Types + "UnionOfTwoCases")]
    [InlineData(Types + "ReadonlyUnionWithMembers")]
    [InlineData(Types + "GenericUnion`1")]
    [InlineData(Types + "PartialUnionWithInterface")]
    [InlineData(Types + "ClassWithNestedUnion+NestedUnion")]
    [InlineData(Unions + "TopLevelUnion")]
    [InlineData(Unions + "UnionHolder+NestedUnion")]
    [InlineData(Types + "UnionWithNullableValueCase")]
    [InlineData(Types + "GenericClassWithNestedUnion`1+NestedUnionInGenericType")]
    public void AUnionDeclarationIsAStructFlaggedInTheBag(string path)
    {
        var union = parsed.Main.Type(path);
        Assert.Equal(TypeKind.Struct, union.TypeKind);
        Assert.Equal(true, union.Bag("csharp.union"));
        Assert.Equal(Origin.Declared, union.Origin);
        Assert.NotEmpty(union.Locations);
        Assert.Contains(IUnion, parsed.Main.ImplementsOf(union.Id.Value));
    }

    [Fact]
    public void ATypeMarkedWithTheUnionAttributeKeepsItsOwnKindAndCarriesTheFlag()
    {
        var custom = parsed.Main.Type(Types + "CustomUnionClass");
        Assert.Equal(TypeKind.Class, custom.TypeKind);
        Assert.Equal(true, custom.Bag("csharp.union"));
        Assert.Contains(IUnion, parsed.Main.ImplementsOf(custom.Id.Value));
        Assert.Equal(Origin.Declared, parsed.Main.Property(Types + "CustomUnionClass.Value").Origin);
        Assert.Equal(Origin.Declared, parsed.Main.Method(Types + "CustomUnionClass#.ctor(string)").Origin);
    }

    [Fact]
    public void AFileLocalUnionIsFileVisible()
    {
        var union = Assert.Single(parsed.Main.Nodes.OfType<TypeNode>(), type => type.Name == "FileLocalUnion");
        Assert.Equal(Visibility.File, union.Visibility);
        Assert.Equal(true, union.Bag("csharp.union"));
        Assert.Equal(true, union.Bag("csharp.isFileLocal"));
    }

    [Fact]
    public void AUnionOfTheOtherProjectIsANodeThereAndAReferenceHere()
    {
        const string Union = "CSharpSyntax.OtherProject.Projection.UnionFromOtherProject";
        Assert.Equal(true, parsed.Other.Type(Union).Bag("csharp.union"));
        Assert.False(parsed.Main.Has("T:" + Union));
        Assert.False(parsed.Main.HasStub("T:" + Union));
        Assert.Equal(Union, parsed.Main.Property(Unions + "UnionHolder.UnionFromOtherProjectAsState").Type.Canonical);
        Assert.Equal("M:" + Union + "#IsText()", Assert.Single(parsed.Main.Invokes($"M:{Unions}CallsThroughUnion#ViaUnionFromOtherProject({Unions}UnionHolder)")).To.Value);
    }

    [Fact]
    public void OnlyUnionsCarryTheFlag()
    {
        Assert.Null(parsed.Main.Type(Types + "PlainStruct").Bag("csharp.union"));
        Assert.Null(parsed.Main.Type(Types + "UnionCaseRecord").Bag("csharp.union"));
        Assert.Null(parsed.Main.Type(Unions + "UnionHolder+NestedCaseA").Bag("csharp.union"));
    }

    [Fact]
    public void AUnionKeepsItsOtherTypeFacts()
    {
        Assert.Equal(true, parsed.Main.Type(Types + "ReadonlyUnionWithMembers").Bag("csharp.isReadonlyStruct"));
        Assert.Null(parsed.Main.Type(Types + "UnionOfTwoCases").Bag("csharp.isReadonlyStruct"));
        var partial = parsed.Main.Type(Types + "PartialUnionWithInterface");
        Assert.Equal(true, partial.Bag("csharp.partial"));
        Assert.Equal(2, partial.Locations.Count);
        Assert.Equal("System.ObsoleteAttribute", Assert.Single(partial.Annotations).Type.Canonical);
        Assert.Contains("System.IComparable", parsed.Main.ImplementsOf(partial.Id.Value));
        Assert.Equal("T", Assert.Single(parsed.Main.Type(Types + "GenericUnion`1").TypeParameters).Name);
        Assert.Equal("NoesisVision.Annotations.Logical.ValueObjectAttribute", Assert.Single(parsed.Main.Type(Unions + "TopLevelUnion").Annotations).Type.Canonical);
    }

    [Fact]
    public void EveryCaseIsAGeneratedConstructorOfTheUnion()
    {
        const string Union = Types + "ReadonlyUnionWithMembers";
        foreach (var caseType in new[] { Types + "UnionCaseClass", Types + "UnionCaseRecord", "int" })
        {
            var constructor = parsed.Main.Method($"{Union}#.ctor({caseType})");
            Assert.Equal(MethodKind.Constructor, constructor.MethodKind);
            Assert.Equal(Origin.Generated, constructor.Origin);
            Assert.Empty(constructor.Locations);
            Assert.True(parsed.Main.Contains("T:" + Union, constructor.Id.Value));
        }
        Assert.True(parsed.Main.Has("M:" + Types + "GenericUnion`1#.ctor(!0)"));
        Assert.True(parsed.Main.Has("M:" + Types + "UnionWithNullableValueCase#.ctor(System.Nullable`1[int])"));
        var parameterless = parsed.Main.Method(Union + "#.ctor()");
        Assert.Equal(Origin.Generated, parameterless.Origin);
        Assert.Empty(parameterless.Signature.Parameters);
        Assert.Null(parsed.Main.Type(Union).Bag("csharp.primaryConstructor"));
    }

    [Fact]
    public void TheSynthesisedValueIsAGeneratedPropertyThatImplementsIUnion()
    {
        var value = parsed.Main.Property(Types + "UnionOfTwoCases.Value");
        Assert.Equal(Origin.Generated, value.Origin);
        Assert.Empty(value.Locations);
        Assert.Equal("object?", value.Type.Canonical);
        Assert.Equal(Visibility.Public, value.Visibility);
        Assert.Equal([Accessor.Get], value.Accessors);
        var implemented = Assert.Single(parsed.Main.ImplementsMembersOf(value.Id.Value));
        Assert.Equal("P:" + IUnion + ".Value", implemented.To.Value);
        Assert.Equal(IUnion, implemented.Interface.Canonical);
    }

    [Theory]
    [InlineData(Types + "ReadonlyUnionWithMembers")]
    [InlineData(Types + "GenericUnion`1")]
    [InlineData(Types + "PartialUnionWithInterface")]
    [InlineData(Types + "ClassWithNestedUnion+NestedUnion")]
    [InlineData(Unions + "TopLevelUnion")]
    [InlineData(Unions + "UnionHolder+NestedUnion")]
    public void EveryUnionDeclarationHasTheGeneratedValue(string union)
    {
        Assert.Equal(Origin.Generated, parsed.Main.Property(union + ".Value").Origin);
        Assert.True(parsed.Main.Contains("T:" + union, "P:" + union + ".Value"));
    }

    [Fact]
    public void IUnionAndItsValueAreStubs()
    {
        var type = parsed.Main.Stub("T:" + IUnion);
        Assert.Equal(TypeKind.Interface, type.TypeKind);
        Assert.Equal("A:System.Runtime@11.0.0.0", type.Artifact!.Value.Value);
        Assert.Equal(StubKind.Property, parsed.Main.Stub("P:" + IUnion + ".Value").Kind);
    }

    [Fact]
    public void AnImplicitConversionFromACaseToTheUnionInvokesNoUnionConstructor()
    {
        var initializer = parsed.Main.Invokes("F:" + Types + "ClassWithNestedUnion._field").Select(edge => edge.To.Value).ToArray();
        Assert.Equal(["M:" + Types + "ClassWithNestedUnion+NestedCase#.ctor()"], initializer);
        Assert.DoesNotContain(parsed.Main.Edges<InvokesEdge>(), edge => edge.To.Value.StartsWith("M:" + Types + "ClassWithNestedUnion+NestedUnion#.ctor(", StringComparison.Ordinal));
    }

    [Fact]
    public void DeclaredMembersBelongToTheUnion()
    {
        const string Union = Types + "ReadonlyUnionWithMembers";
        var method = parsed.Main.Method(Union + "#UnionMethod()");
        Assert.Equal(Origin.Declared, method.Origin);
        Assert.Equal(Visibility.Public, method.Visibility);
        Assert.True(parsed.Main.Contains("T:" + Union, method.Id.Value));
        Assert.Equal(Origin.Declared, parsed.Main.Property(Union + ".UnionProperty").Origin);
        Assert.True(parsed.Main.Contains("T:" + Union, "P:" + Union + ".UnionProperty"));
        Assert.True(parsed.Main.Contains("T:" + Unions + "TopLevelUnion", "M:" + Unions + "TopLevelUnion#IsFirst()"));
        Assert.True(parsed.Main.Contains("T:" + Unions + "UnionHolder+NestedUnion", "M:" + Unions + "UnionHolder+NestedUnion#Weight()"));
    }

    [Theory]
    [InlineData(Types + "ClassWithNestedUnion", "NestedUnion")]
    [InlineData(Types + "ClassWithNestedUnion", "NestedCase")]
    [InlineData(Unions + "UnionHolder", "NestedUnion")]
    [InlineData(Unions + "UnionHolder", "NestedCaseA")]
    [InlineData(Unions + "UnionHolder", "NestedCaseB")]
    public void ANestedUnionAndItsNestedCasesAreContainedByTheOuterTypeOnly(string outer, string nested)
    {
        var container = Assert.Single(parsed.Main.Edges<ContainsEdge>(), edge => edge.To.Value == $"T:{outer}+{nested}");
        Assert.Equal("T:" + outer, container.From.Value);
    }

    [Fact]
    public void ATopLevelUnionIsContainedByItsNamespace() =>
        Assert.True(parsed.Main.Contains("N:CSharpSyntax.Projection.Unions", "T:" + Unions + "TopLevelUnion"));

    [Fact]
    public void AUnionTypesMembersAndParameters()
    {
        Assert.Equal(Unions + "UnionHolder+NestedUnion", parsed.Main.Property(Unions + "UnionHolder.UnionAsState").Type.Canonical);
        Assert.Equal($"System.Nullable`1[{Unions}TopLevelUnion]", parsed.Main.Property(Unions + "UnionHolder.OptionalUnionAsState").Type.Canonical);
        var input = parsed.Main.Method($"{Unions}UnionHolder#UnionAsInput({Unions}TopLevelUnion,{Unions}UnionHolder+NestedUnion)");
        Assert.Equal([Unions + "TopLevelUnion", Unions + "UnionHolder+NestedUnion"], input.Signature.Parameters.Select(parameter => parameter.Type.Canonical));
        Assert.Equal(Unions + "UnionHolder+NestedUnion", parsed.Main.Method(Unions + "UnionHolder#UnionAsOutput()").Signature.ReturnType.Canonical);
    }

    [Fact]
    public void CallsThroughAUnionValueBind()
    {
        var viaParameter = Assert.Single(parsed.Main.Invokes($"M:{Types}ClassWithNestedUnion#CallsThroughUnion({Types}ReadonlyUnionWithMembers)"));
        Assert.Equal("M:" + Types + "ReadonlyUnionWithMembers#UnionMethod()", viaParameter.To.Value);
        Assert.Equal("M:" + Unions + "TopLevelUnion#IsFirst()", Assert.Single(parsed.Main.Invokes($"M:{Unions}CallsThroughUnion#ViaParameter({Unions}TopLevelUnion)")).To.Value);
        Assert.Equal("M:" + Unions + "UnionHolder+NestedUnion#Weight()", Assert.Single(parsed.Main.Invokes($"M:{Unions}CallsThroughUnion#ViaState({Unions}UnionHolder)")).To.Value);
    }

    [Fact]
    public void PatternsOverAUnionUseTheCaseTypes()
    {
        var uses = parsed.Main.UsesTypes("M:" + Unions + "UnionHolder+NestedUnion#Weight()").Select(edge => edge.To.Canonical).ToArray();
        Assert.Contains(Unions + "UnionHolder+NestedCaseA", uses);
        Assert.Contains(Unions + "UnionHolder+NestedCaseB", uses);
    }

    [Fact]
    public void IsPatternsOverAUnionUseTheCaseTypes()
    {
        Assert.Equal([Types + "UnionCaseClass"], parsed.Main.UsesTypes("M:" + Types + "ReadonlyUnionWithMembers#UnionMethod()").Select(edge => edge.To.Canonical));
        Assert.Contains(Types + "UnionCaseRecord", parsed.Main.UsesTypes($"M:{Types}ClassWithNestedUnion#UsesUnion({Types}UnionOfTwoCases)").Select(edge => edge.To.Canonical));
        Assert.Equal([Unions + "FirstCase"], parsed.Main.UsesTypes("M:" + Unions + "TopLevelUnion#IsFirst()").Select(edge => edge.To.Canonical));
    }
}
