using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Noesis.Parser.Model;
using Noesis.Parser.Tests.Infrastructure;

namespace Noesis.Parser.Tests;

/// <summary>The section <c>specs</c>, read from the specs under CSharpSyntax/Projection/Specs.</summary>
public partial class SpecTests(ParsedFixture parsed)
{
    private const string Specs = "CSharpSyntax.Projection.Specs.";
    private const string Declarations = "F:" + Specs + "SpecDeclarations.";
    private const string Describe = "M:CSharpSyntax.Projection.Behaviors.UseCaseService#Describe()";
    private const string EntryPointCommand = "M:CSharpSyntax.Projection.Behaviors.BehaviorForms#EntryPointCommand()";
    private const string DtoInputAndOutput = "M:CSharpSyntax.Projection.Behaviors.BehaviorForms#DtoInputAndOutput(CSharpSyntax.Projection.Blocks.DtoBlock)";
    private const string UnreadableSpecs = "code-parsers/dotnet/test/fixtures/CSharpSyntax/Projection/Specs/UnreadableSpecs.cs";

    private SpecsSection Section => parsed.Main.Specs;

    [Fact]
    public void ARuleHasItsKindAndTheMethodOfItsBehavior()
    {
        Assert.Equal(new SpecRule(new NodeId(Declarations + "CommandsAreAccepted"), "Commands are accepted", SpecRuleKind.Validation, new NodeId(EntryPointCommand)), Rule("CommandsAreAccepted"));
        Assert.Equal(new SpecRule(new NodeId(Declarations + "DTOChangesAreChecked"), "DTO changes are checked", SpecRuleKind.StateChange, new NodeId(DtoInputAndOutput)), Rule("DTOChangesAreChecked"));
    }

    [Fact]
    public void AUseCaseIsTheMethodOfItsMethodGroup() => Assert.Equal(new NodeId(Describe), Rule("DescriptionsAreDecimal").Behavior);

    [Fact]
    public void AGivenNameIsKeptAsItIs()
    {
        Assert.Equal("Numbers are described in decimal", Rule("DescriptionsAreDecimal").Name);
        Assert.Equal("B2B client", Assert.Single(Section.Actors, actor => actor.Node.Value == Declarations + "Client").Name);
        Assert.Equal("A number is described", Scenario("RuleScenarios#NumberIsDescribed(int,string)").Name);
    }

    [Fact]
    public void AManualProcessAndAnActorAreNamedByTheirField()
    {
        Assert.Equal([new SpecManualProcess(new NodeId(Declarations + "OrderingByHand"), "Ordering by hand")], Section.ManualProcesses);
        Assert.Equal("Clerk", Assert.Single(Section.Actors, actor => actor.Node.Value == Declarations + "Clerk").Name);
    }

    [Fact]
    public void TheWhenOfARuleScenarioRunsTheBehaviorOfTheRule()
    {
        var scenario = Scenario("RuleScenarios#CommandIsAccepted()");
        Assert.Equal(new SpecIllustrates(SpecElementKind.Rule, new NodeId(Declarations + "CommandsAreAccepted")), scenario.Illustrates);
        Assert.Equal(
            [
                (SpecStepKind.Given, "a service", (string?)null),
                (SpecStepKind.When, "the command is sent", EntryPointCommand),
                (SpecStepKind.Then, "nothing is refused", null),
            ],
            scenario.Steps.Select(step => (step.Kind, step.Text, step.Behavior?.Value)));
        Assert.All(scenario.Steps, step => Assert.Null(step.Actor));
    }

    [Fact]
    public void TwoRoundsKeepTheirOrderAndEveryAndTakesTheKindOfItsStage() =>
        Assert.Equal(
            [
                (SpecStepKind.Given, "a dto"),
                (SpecStepKind.Given, "another dto"),
                (SpecStepKind.When, "the dto is changed"),
                (SpecStepKind.Then, "the change is accepted"),
                (SpecStepKind.When, "the dto is changed again"),
                (SpecStepKind.Then, "the second change is refused"),
                (SpecStepKind.Then, "the dto is as before"),
            ],
            Scenario("RuleScenarios#DtoIsChangedOnlyOnce()").Steps.Select(step => (step.Kind, step.Text)));

    [Fact]
    public void AHoleIsAPlaceholderForAParameterTheValueOfAConstantAndTheNameOfAStaticMember()
    {
        Assert.Equal(
            ["<number> is described in at most 3 default unit at second level", "the description is <description>"],
            Scenario("RuleScenarios#NumberIsDescribed(int,string)").Steps.Select(step => step.Text));
        Assert.Equal(
            "the command is sent with <text>, split by separator",
            Scenario("RuleScenarios#ValuesOfEveryKindAreExamples(string,int[],CSharpSyntax.Projection.Blocks.EnumBlock,System.Type,double,bool)").Steps[0].Text);
    }

    [Fact]
    public void TheRowsOfATheoryAreItsExamples() =>
        Assert.Equivalent(
            new SpecExamples(["number", "description"], [["1", "1"], ["10", "10"]]),
            Scenario("RuleScenarios#NumberIsDescribed(int,string)").Examples,
            strict: true);

    [Fact]
    public void AnExampleIsTheTextOfItsValue() =>
        Assert.Equivalent(
            new SpecExamples(
                ["text", "numbers", "kind", "type", "ratio", "flag"],
                [["null", "[1, 2]", "Second", "DtoBlock", "1.5", "true"], ["text", "[]", "First", "int", "-2", "false"]]),
            Scenario("RuleScenarios#ValuesOfEveryKindAreExamples(string,int[],CSharpSyntax.Projection.Blocks.EnumBlock,System.Type,double,bool)").Examples,
            strict: true);

    [Fact]
    public void ARowOfOneNullIsOneNullValue() =>
        Assert.Equivalent(new SpecExamples(["text"], [["null"]]), Scenario("RuleScenarios#ANullRowIsOneNullValue(string)").Examples, strict: true);

    [Fact]
    public void ARuleAndABehaviorOfAnotherProjectAreItsFieldsAndItsMethod()
    {
        const string Target = "M:CSharpSyntax.OtherProject.Projection.BlockFromOtherProject#Target()";
        var scenario = Scenario("RuleScenarios#ATargetIsReached()");
        Assert.Equal(new SpecIllustrates(SpecElementKind.Rule, new NodeId("F:CSharpSyntax.OtherProject.Specs.SpecsInOtherProject.TargetsAreReached")), scenario.Illustrates);
        Assert.Equal([Target, Target, null], scenario.Steps.Select(step => step.Behavior?.Value));
        Assert.Equal(
            new SpecRule(new NodeId("F:CSharpSyntax.OtherProject.Specs.SpecsInOtherProject.TargetsAreReached"), "Targets are reached", SpecRuleKind.Coordination, new NodeId(Target)),
            Assert.Single(parsed.Other.Specs.Rules));
    }

    [Fact]
    public void OnlyTheFirstOfTwoScenariosOfOneMethodIsRead() =>
        Assert.Equal("the command is sent in the morning", Scenario("UnreadableScenarios#TwoScenarios()").Steps[0].Text);

    [Fact]
    public void EveryStepOfAProcessHasAnActorAndABehavior()
    {
        var scenario = Scenario("ProcessScenarios#ClerkDescribesWhatTheClientSent()");
        Assert.Equal(new SpecIllustrates(SpecElementKind.ManualProcess, new NodeId(Declarations + "OrderingByHand")), scenario.Illustrates);
        Assert.Equal(
            [
                (SpecStepKind.Given, Declarations + "Clerk", Describe),
                (SpecStepKind.When, Declarations + "Client", EntryPointCommand),
                (SpecStepKind.When, Declarations + "Clerk", Describe),
                (SpecStepKind.Then, Declarations + "Client", Describe),
            ],
            scenario.Steps.Select(step => (step.Kind, step.Actor?.Value, step.Behavior?.Value)));
        Assert.Null(scenario.Examples);
    }

    [Fact]
    public void AStepRunsFromTheNameOfItsMethodToTheEndOfItsCall()
    {
        var location = Scenario("RuleScenarios#CommandIsAccepted()").Steps[1].Location;
        Assert.Equal(new SourceSpan("code-parsers/dotnet/test/fixtures/CSharpSyntax/Projection/Specs/RuleScenarios.cs", 26, 10, 26, 37), location);
    }

    [Fact]
    public void ABehaviorThatCannotBeResolvedIsNull()
    {
        Assert.Null(Rule("BehaviorAtRunTime", "UnreadableDeclarations.").Behavior);
        Assert.All(Scenario("UnreadableScenarios#BehaviorsNotResolved()").Steps, step => Assert.Null(step.Behavior));
    }

    [Fact]
    public void ATheoryWithAnotherSourceOfRowsHasNoExamples() => Assert.Null(Scenario("UnreadableScenarios#RowsFromAMember(int)").Examples);

    [Fact]
    public void ASpecThatCannotBeReadIsLeftOut()
    {
        Assert.Equal(
            [
                "F:" + Specs + "SpecDeclarations.CommandsAreAccepted",
                "F:" + Specs + "SpecDeclarations.CommandsAreAcceptedToo",
                "F:" + Specs + "SpecDeclarations.CountsAreKept",
                "F:" + Specs + "SpecDeclarations.DTOChangesAreChecked",
                "F:" + Specs + "SpecDeclarations.DescriptionsAreDecimal",
                "F:" + Specs + "SpecDeclarations.SettingsAreRead",
                "F:" + Specs + "UnreadableDeclarations.BehaviorAtRunTime",
            ],
            Section.Rules.Select(rule => rule.Node.Value));
        Assert.Equal([Declarations + "Clerk", Declarations + "Client"], Section.Actors.Select(actor => actor.Node.Value));
        Assert.Equal(
            [
                "M:" + Specs + "ProcessScenarios#ClerkDescribesWhatTheClientSent()",
                "M:" + Specs + "ProcessScenarios#TheClerkCounts()",
                "M:" + Specs + "RuleScenarios#ACountIsKept()",
                "M:" + Specs + "RuleScenarios#ANullRowIsOneNullValue(string)",
                "M:" + Specs + "RuleScenarios#ATargetIsReached()",
                "M:" + Specs + "RuleScenarios#CommandIsAccepted()",
                "M:" + Specs + "RuleScenarios#DtoIsChangedOnlyOnce()",
                "M:" + Specs + "RuleScenarios#NumberIsDescribed(int,string)",
                "M:" + Specs + "RuleScenarios#ValuesOfEveryKindAreExamples(string,int[],CSharpSyntax.Projection.Blocks.EnumBlock,System.Type,double,bool)",
                "M:" + Specs + "UnreadableScenarios#BehaviorsNotResolved()",
                "M:" + Specs + "UnreadableScenarios#RowsFromAMember(int)",
                "M:" + Specs + "UnreadableScenarios#TwoScenarios()",
            ],
            Section.Scenarios.Select(scenario => scenario.Node.Value));
    }

    /// <summary>
    /// Each member of the fixture of unreadable specs has the warnings its doc comment names, as many
    /// times as it names them, and no member has others.
    /// </summary>
    [Fact]
    public void ASpecThatCannotBeReadIsAWarningWhereItIsWritten()
    {
        var root = CSharpSyntaxTree.ParseText(File.ReadAllText(Path.Combine(RepositoryPaths.Root, UnreadableSpecs)), path: UnreadableSpecs, cancellationToken: TestContext.Current.CancellationToken)
            .GetRoot(TestContext.Current.CancellationToken);
        var members = root.DescendantNodes().OfType<MemberDeclarationSyntax>()
            .Where(member => member is not (BaseTypeDeclarationSyntax or BaseNamespaceDeclarationSyntax)).ToList();
        var warnings = parsed.Main.Diagnostics.Where(diagnostic => diagnostic.Code.StartsWith("NS20", StringComparison.Ordinal)).ToList();
        Assert.All(warnings, diagnostic =>
        {
            Assert.Equal(DiagnosticSeverity.Warning, diagnostic.Severity);
            Assert.Equal(UnreadableSpecs, diagnostic.Location?.File);
        });
        Assert.NotEmpty(warnings);

        Assert.Equal(
            members.SelectMany(member => Warnings().Matches(member.GetLeadingTrivia().ToFullString()).Select(code => $"{NameOf(member)} {code.Value}")).Order(),
            warnings.Select(diagnostic => $"{NameOf(members.Single(member => Spans(member, diagnostic.Location!.StartLine)))} {diagnostic.Code}").Order());
    }

    private static string NameOf(MemberDeclarationSyntax member) => member switch
    {
        MethodDeclarationSyntax method => method.Identifier.Text,
        PropertyDeclarationSyntax property => property.Identifier.Text,
        FieldDeclarationSyntax field => field.Declaration.Variables[0].Identifier.Text,
        _ => member.Kind().ToString(),
    };

    private static bool Spans(MemberDeclarationSyntax member, int line)
    {
        var span = member.GetLocation().GetLineSpan();
        return line > span.StartLinePosition.Line && line <= span.EndLinePosition.Line + 1;
    }

    [GeneratedRegex(@"NS20\d\d")]
    private static partial Regex Warnings();

    [Fact]
    public void AProjectWithoutTheToolkitHasNoSpecs()
    {
        var specs = parsed.LibraryWithoutBlocks.Specs;
        Assert.Empty(specs.Rules);
        Assert.Empty(specs.ManualProcesses);
        Assert.Empty(specs.Actors);
        Assert.Empty(specs.Scenarios);
    }

    private SpecRule Rule(string field, string type = "SpecDeclarations.") =>
        Assert.Single(Section.Rules, rule => rule.Node.Value == "F:" + Specs + type + field);

    private SpecScenario Scenario(string method) =>
        Assert.Single(Section.Scenarios, scenario => scenario.Node.Value == "M:" + Specs + method);
}
