using Noesis.Parser.Model;
using Noesis.Parser.Tests.Infrastructure;

namespace Noesis.Parser.Tests;

/// <summary>The code model facts the system model builder reads off the annotated part of the fixture.</summary>
public class ProjectionFixtureTests(ParsedFixture parsed)
{
    private const string Projection = "CSharpSyntax.Projection.";
    private const string Annotations = "NoesisVision.Annotations.";

    [Fact]
    public void ExcludeFromScanStaysOnTheTypeAndOnEveryKindOfMember()
    {
        const string Block = Projection + "Exclusions.BlockWithExcludedMembers";
        Assert.Contains(Annotations + "ExcludeFromScanAttribute", AnnotationsOf("T:" + Projection + "Exclusions.ExcludedBlock"));
        Assert.Contains(Annotations + "ExcludeFromScanAttribute", AnnotationsOf("M:" + Block + "#ExcludedBehavior()"));
        Assert.Contains(Annotations + "ExcludeFromScanAttribute", AnnotationsOf("P:" + Block + ".ExcludedState"));
        Assert.Contains(Annotations + "ExcludeFromScanAttribute", AnnotationsOf("F:" + Block + ".ExcludedStateField"));
        Assert.Contains(Annotations + "ExcludeFromScanAttribute", AnnotationsOf("F:" + Block + "._excludedCollaborator"));
        Assert.Empty(AnnotationsOf("M:" + Block + "#KeptBehavior()"));
    }

    [Theory]
    [InlineData("DtoBlock")]
    [InlineData("DtoRecordStructBlock")]
    [InlineData("DtoInterfaceBlock")]
    public void TheDtoAnnotationStaysOnAClassAStructAndAnInterface(string type) =>
        Assert.Equal([Annotations + "Logical.DtoAttribute"], AnnotationsOf("T:" + Projection + "Blocks." + type));

    [Fact]
    public void ApplyOnNamespaceIsANamedArgumentOfANamespaceExclusion() =>
        AssertApplyOnNamespace(ExcludeFromScanOf(parsed.Main.Type(Projection + "Exclusions.ExcludedByNamespace.ExcludesItsNamespace").Annotations));

    [Fact]
    public void ApplyOnNamespaceIsANamedArgumentOfANamespaceLayer() =>
        AssertApplyOnNamespace(LayerOf(Projection + "Layers.WithNamespaceLayer.DeclaresNamespaceLayer"));

    [Fact]
    public void ADirectLayerHasNoApplyOnNamespaceArgument() =>
        Assert.DoesNotContain(LayerOf(Projection + "Layers.BlockWithDirectLayer").Arguments, argument => argument.Name == "ApplyOnNamespace");

    [Theory]
    [InlineData("Layers.WithNamespaceLayer.DeclaresNamespaceLayer", "Namespace")]
    [InlineData("Layers.BlockWithDirectLayer", "Direct")]
    [InlineData("Layers.StructBlockWithDirectLayer", "Direct")]
    [InlineData("Layers.DelegateBlockWithDirectLayer", "Delegate layer")]
    [InlineData("Layers.OuterWithFartherLayer+MiddleWithNearerLayer", "Nearer outer")]
    public void ALayerNameIsThePositionalNameArgument(string type, string name) =>
        Assert.Equal($"\"{name}\"", Literal(LayerOf(Projection + type), "name"));

    [Fact]
    public void AnAnnotationOnAPrimaryConstructorParameterStaysOnTheParameter()
    {
        var constructor = parsed.Main.Nodes.OfType<MethodNode>().Single(method => method.Id.Value.StartsWith("M:" + Projection + "Exclusions.BlockWithExcludedCapturedParameter#.ctor(", StringComparison.Ordinal));
        var excluded = constructor.Parameter("excludedCapturedParameter");
        Assert.Equal(Annotations + "ExcludeFromScanAttribute", Assert.Single(excluded.Annotations).Type.Canonical);
        Assert.Equal(true, excluded.Bag("csharp.captured"));
        var kept = constructor.Parameter("keptCapturedParameter");
        Assert.Empty(kept.Annotations);
        Assert.Equal(true, kept.Bag("csharp.captured"));
    }

    [Fact]
    public void AnAnnotationOnAPositionalParameterStaysOnTheParameterAndNotOnItsProperty()
    {
        const string Record = Projection + "Exclusions.RecordWithExcludedPositionalParameter";
        var constructor = parsed.Main.Method(Record + "#.ctor(int,int)");
        Assert.Equal(true, constructor.Bag("csharp.primaryConstructor"));
        Assert.Equal(Annotations + "ExcludeFromScanAttribute", Assert.Single(constructor.Parameter("ExcludedPositional").Annotations).Type.Canonical);
        Assert.Empty(constructor.Parameter("KeptPositional").Annotations);
        var property = parsed.Main.Property(Record + ".ExcludedPositional");
        Assert.Empty(property.Annotations);
        Assert.Equal(true, property.Bag("csharp.positional"));
    }

    [Fact]
    public void AnAnnotationOnTheReturnOfAMethodOrADelegateIsAReturnAnnotation()
    {
        const string Exclusions = Projection + "Exclusions.";
        var method = parsed.Main.Method(Exclusions + "BlockWithExcludedSignatureParts#BehaviorWithExcludedReturn(int)");
        Assert.Equal(Annotations + "ExcludeFromScanAttribute", Assert.Single(method.Signature.ReturnAnnotations).Type.Canonical);
        Assert.Empty(method.Annotations);
        var withParameter = parsed.Main.Method(Exclusions + "BlockWithExcludedSignatureParts#BehaviorWithExcludedParameter(int,int,int)");
        Assert.Empty(withParameter.Signature.ReturnAnnotations);
        Assert.Equal(Annotations + "ExcludeFromScanAttribute", Assert.Single(withParameter.Parameter("excluded").Annotations).Type.Canonical);
        var block = parsed.Main.Type(Exclusions + "DelegateBlockWithExcludedReturn");
        Assert.Equal(Annotations + "ExcludeFromScanAttribute", Assert.Single(block.DelegateSignature!.ReturnAnnotations).Type.Canonical);
        Assert.Equal([Annotations + "Logical.InAdapterAttribute"], block.Annotations.Select(annotation => annotation.Type.Canonical));
    }

    [Fact]
    public void AnExcludedDelegateKeepsEveryAnnotation() =>
        Assert.Equal(
            [Annotations + "ExcludeFromScanAttribute", Annotations + "Logical.InAdapterAttribute", Annotations + "Logical.BehaviorAttribute"],
            AnnotationsOf("T:" + Projection + "Exclusions.ExcludedDelegateBlock"));

    [Fact]
    public void AnAnnotationOnTheBackingFieldOfAnAutoPropertyTravelsInThePropertysBag()
    {
        var property = parsed.Main.Property(Projection + "State.NotSourceOfTruthMembers.PropertyWithMarkedBackingField");
        Assert.Empty(property.Annotations);
        Assert.Equal(new[] { "T:" + Annotations + "Logical.IsNotSourceOfTruthAttribute" }, property.Bag("csharp.backingFieldAnnotations"));
    }

    [Fact]
    public void StaticMembersOfBlocksAreNodesWithTheStaticModifier()
    {
        const string Block = Projection + "State.DataBlockWithStaticMembers";
        Assert.Contains(Modifier.Static, parsed.Main.Field(Block + ".StaticFieldIsState").Modifiers);
        Assert.Contains(Modifier.Static, parsed.Main.Field(Block + ".WellKnownInstanceIsState").Modifiers);
        Assert.Equal(Projection + "Blocks.ValueObjectBlock", parsed.Main.Field(Block + ".WellKnownInstanceIsState").Type.Canonical);
        Assert.Contains(Modifier.Static, parsed.Main.Property(Block + ".StaticPropertyIsState").Modifiers);
        Assert.Equal("1", parsed.Main.Field(Block + ".ConstantIsNoState").ConstantValue);
        Assert.Contains(Modifier.Static, parsed.Main.Property(Projection + "Collaborators.DataHolder.StaticPropertyIsCollaboratorNotState").Modifiers);
    }

    [Fact]
    public void OneNamespaceDeclaredInBothProjectsHasItsTypesInEachModel()
    {
        const string Namespace = Projection + "Layers.NamespaceLayerFromMainProject";
        Assert.True(parsed.Main.Contains("N:" + Namespace, "T:" + Namespace + ".DeclaresNamespaceLayerInMainProject"));
        Assert.True(parsed.Other.Contains("N:" + Namespace, "T:" + Namespace + ".OtherProjectBlockOutsideMainProjectsNamespaceLayer"));
        Assert.False(parsed.Main.Has("T:" + Namespace + ".OtherProjectBlockOutsideMainProjectsNamespaceLayer"));
    }

    [Fact]
    public void IsNotSourceOfTruthStaysOnTheTypeThePropertyAndTheField()
    {
        const string State = Projection + "State.";
        const string NotSourceOfTruth = Annotations + "Logical.IsNotSourceOfTruthAttribute";
        Assert.Contains(NotSourceOfTruth, AnnotationsOf("T:" + State + "NotSourceOfTruthType"));
        Assert.Contains(NotSourceOfTruth, AnnotationsOf("T:" + State + "NotSourceOfTruthStruct"));
        Assert.Contains(NotSourceOfTruth, AnnotationsOf("P:" + State + "NotSourceOfTruthMembers.CopiedProperty"));
        Assert.Contains(NotSourceOfTruth, AnnotationsOf("F:" + State + "NotSourceOfTruthMembers.CopiedField"));
        Assert.Empty(AnnotationsOf("P:" + State + "NotSourceOfTruthMembers.OwnProperty"));
        Assert.Contains(NotSourceOfTruth, AnnotationsOf("P:" + State + "NotSourceOfTruthPositional.Copied"));
        Assert.Empty(AnnotationsOf("P:" + State + "NotSourceOfTruthPositional.Own"));
    }

    [Fact]
    public void OnlyTheParametersAMemberBodyUsesAreCapturedInTheHolders()
    {
        const string Collaborators = Projection + "Collaborators.";
        var nonData = parsed.Main.Nodes.OfType<MethodNode>().Single(method => method.Id.Value.StartsWith("M:" + Collaborators + "NonDataHolder#.ctor(", StringComparison.Ordinal));
        Assert.Equal(true, nonData.Bag("csharp.primaryConstructor"));
        Assert.Equal(["capturedParameter", "capturedManyParameter", "capturedParameterAlsoInitializingField", "capturedDataParameterIsState", "capturedPrimitiveParameterIsState"], Captured(nonData));
        Assert.Equal(["capturedByBase"], Captured(parsed.Main.Method(Collaborators + $"BaseHolder#.ctor({Collaborators}CollaboratorRepository)")));
        Assert.Empty(Captured(parsed.Main.Method(Collaborators + $"DerivedHolderHasNoneOfTheBaseCollaborators#.ctor({Collaborators}CollaboratorRepository)")));
        var data = parsed.Main.Nodes.OfType<MethodNode>().Single(method => method.Id.Value.StartsWith("M:" + Collaborators + "DataHolder#.ctor(", StringComparison.Ordinal));
        Assert.Equal(["capturedParameter"], Captured(data));
        var record = parsed.Main.Nodes.OfType<MethodNode>().Single(method => method.Id.Value.StartsWith("M:" + Collaborators + "RecordHolder#.ctor(", StringComparison.Ordinal) && method.Bag("csharp.primaryConstructor") is not null);
        Assert.Empty(Captured(record));
        Assert.Equal(true, parsed.Main.Property(Collaborators + "RecordHolder.PositionalCollaborator").Bag("csharp.positional"));
    }

    [Fact]
    public void CollaboratorMembersOfEveryFormAreNodes()
    {
        const string Holder = Projection + "Collaborators.NonDataHolder";
        Assert.Equal(Visibility.Private, parsed.Main.Field(Holder + "._privateField").Visibility);
        Assert.Contains(Modifier.Static, parsed.Main.Field(Holder + ".StaticField").Modifiers);
        Assert.Equal(Projection + "Collaborators.CollaboratorGateway?", parsed.Main.Field(Holder + "._optionalInPrivateField").Type.Canonical);
        Assert.Equal($"System.Collections.Generic.IReadOnlyList`1[{Projection}Collaborators.CollaboratorService]", parsed.Main.Field(Holder + "._manyInPrivateField").Type.Canonical);
        Assert.Equal(Visibility.Private, parsed.Main.Property(Holder + ".PrivateProperty").Visibility);
        Expect.One(parsed.Main.Accesses("P:" + Holder + ".PropertyWithExplicitBackingField"), edge => edge.To.Value == "F:" + Holder + "._explicitBackingField", "the property reads its backing field");
        Assert.False(parsed.Main.Has("F:" + Holder + ".<PropertyWithFieldKeyword>k__BackingField"));
        Expect.One(parsed.Main.Accesses("P:" + Holder + ".CountReadsFieldButIsNoBackingProperty"), edge => edge.To.Value == "F:" + Holder + "._manyInPrivateField", "a property that reads a field it does not expose");
        Assert.Equal(Projection + "Delegates.DelegateBlock?", parsed.Main.Field(Holder + "._delegateBlockInPrivateField").Type.Canonical);
        Assert.False(parsed.Main.Has("F:" + Projection + "Collaborators.DerivedHolderHasNoneOfTheBaseCollaborators.HeldByBase"));
    }

    [Fact]
    public void WhatAPropertyExposesAndWhatAWrapperHoldsAreInTheModel()
    {
        const string Collaborators = Projection + "Collaborators.";
        var exposing = parsed.Main.Nodes.OfType<MethodNode>().Single(method => method.Id.Value.StartsWith("M:" + Collaborators + "ExposingHolder#.ctor(", StringComparison.Ordinal));
        Assert.Equal(["repository", "service"], Captured(exposing));
        Assert.Equal(Collaborators + "CollaboratorRepository", parsed.Main.Property(Collaborators + "ExposingHolder.Repository").Type.Canonical);
        Expect.One(parsed.Main.Accesses("P:" + Collaborators + "ExposingHolder.Gateway"), edge => edge.To.Value == "F:" + Collaborators + "ExposingHolder._gateway", "the instance property reads the static field");
        Assert.Equal($"System.Lazy`1[{Collaborators}CollaboratorService]", parsed.Main.Field(Collaborators + "WrapperHolder._lazy").Type.Canonical);
        Assert.Equal($"System.Func`1[{Collaborators}CollaboratorRepository]?", parsed.Main.Field(Collaborators + "WrapperHolder._factory").Type.Canonical);
        Assert.Contains(Modifier.Abstract, parsed.Main.Property(Collaborators + "AbstractHolder.AbstractPropertyIsCollaborator").Modifiers);
        Assert.True(parsed.Main.Has("P:" + Collaborators + "InterfaceHolder.InterfacePropertyIsCollaborator"));
    }

    [Fact]
    public void AnAnnotatedDelegateKeepsItsAnnotationsAndSignature()
    {
        const string Delegates = Projection + "Delegates.";
        var block = parsed.Main.Type(Delegates + "DelegateBlock");
        Assert.Equal(TypeKind.Delegate, block.TypeKind);
        Assert.Equal([Annotations + "Logical.InAdapterAttribute"], block.Annotations.Select(annotation => annotation.Type.Canonical));
        Assert.Equal(["input", "count"], block.DelegateSignature!.Parameters.Select(parameter => parameter.Name));
        Assert.Equal(Delegates + "DelegateOutput", block.DelegateSignature.ReturnType.Canonical);
        var named = Assert.Single(parsed.Main.Type(Delegates + "DelegateBlockNamedByAnnotation").Annotations);
        Assert.Equal("\"Custom name\"", Literal(named, "name"));
        var withBehavior = parsed.Main.Type(Delegates + "DelegateBlockWithNamedBehavior");
        var behavior = Assert.Single(withBehavior.Annotations, annotation => annotation.Type.Canonical == Annotations + "Logical.BehaviorAttribute");
        Assert.Equal("\"Named delegate behavior\"", Literal(behavior, "name"));
        Assert.Contains(withBehavior.Annotations, annotation => annotation.Type.Canonical == Annotations + "Logical.InAdapterAttribute");
        Assert.Empty(parsed.Main.Type(Delegates + "DelegateWithoutAnnotation").Annotations);
    }

    private IEnumerable<string> AnnotationsOf(string id) => parsed.Main.AnnotationsOf(id).Select(annotation => annotation.Type.Canonical);

    private static string[] Captured(MethodNode constructor) =>
        constructor.Signature.Parameters.Where(parameter => Equals(parameter.Bag("csharp.captured"), true)).Select(parameter => parameter.Name).ToArray();

    private static string Literal(Annotation annotation, string argument) =>
        Assert.IsType<LiteralAnnotationValue>(Assert.Single(annotation.Arguments, candidate => candidate.Name == argument).Value).Text;

    private static Annotation ExcludeFromScanOf(IEnumerable<Annotation> annotations) =>
        Assert.Single(annotations, annotation => annotation.Type.Canonical == Annotations + "ExcludeFromScanAttribute");

    private Annotation LayerOf(string type) =>
        Assert.Single(parsed.Main.Type(type).Annotations, annotation => annotation.Type.Canonical == Annotations + "Logical.LayerAttribute");

    private static void AssertApplyOnNamespace(Annotation annotation)
    {
        var argument = Assert.Single(annotation.Arguments, candidate => candidate.Name == "ApplyOnNamespace");
        Assert.False(argument.Positional);
        Assert.Equal("true", Assert.IsType<LiteralAnnotationValue>(argument.Value).Text);
    }
}
