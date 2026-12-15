using System;
using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Shared.Specs;

namespace NoesisVision.BddToolkit.Analyzers;

/// <summary>
/// BDD101 to BDD107 on the specs of a compilation, with one reader of specs for all: the reader the C#
/// parser uses, so the analyzers and the scan agree on what a spec is. Generated code is not analyzed.
/// </summary>
[DiagnosticAnalyzer(LanguageNames.CSharp)]
[InAdapter]
public sealed class SpecAnalyzer : DiagnosticAnalyzer
{
    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics { get; } = ImmutableArray.Create(
        Descriptors.ScenarioNotReadable, Descriptors.NotADeclaringField, Descriptors.TextNotReadable,
        Descriptors.BehaviorNotOneCall, Descriptors.NotAConstantName, Descriptors.NotAUseCase,
        Descriptors.SubjectOfAnotherType);

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(start =>
        {
            if (SpecGrammar.Of(start.Compilation) is not { } grammar) return;
            var reader = new SpecShapeReader(grammar, SemanticModels.Of(start.Compilation));
            var useCase = start.Compilation.GetTypeByMetadataName("NoesisVision.TechToolkit.UseCase`2");
            var ruleScenario = start.Compilation.GetTypeByMetadataName("NoesisVision.BddToolkit.RuleScenario`2");
            start.RegisterSemanticModelAction(analysis =>
            {
                foreach (var problem in reader.Read(analysis.SemanticModel, analysis.CancellationToken).Problems)
                    analysis.ReportDiagnostic(Diagnostic.Create(DescriptorOf(problem.Kind), problem.Location, problem.Message));
            });
            start.RegisterOperationAction(analysis =>
            {
                var call = (IInvocationOperation)analysis.Operation;
                ReportInvalidName(analysis, call, grammar);
                if (useCase is not null) UseCaseBehaviors.Analyze(analysis, call, grammar, useCase);
                if (ruleScenario is not null) RuleSubjects.Analyze(analysis, call, grammar, reader, ruleScenario);
            }, OperationKind.Invocation);
        });
    }

    private static void ReportInvalidName(OperationAnalysisContext analysis, IInvocationOperation call, SpecGrammar grammar)
    {
        if (grammar.MarkOf(call.TargetMethod) is not (GrammarMark.DeclaresRule or GrammarMark.DeclaresManualProcess
            or GrammarMark.DeclaresActor or GrammarMark.ScenarioStart)) return;
        var given = call.Arguments.FirstOrDefault(argument =>
            argument.Parameter?.Name == "name" && argument.ArgumentKind != ArgumentKind.DefaultValue);
        if (given?.Value.ConstantValue is not { HasValue: true, Value: string name } || ElementNames.IsValid(name)) return;
        analysis.ReportDiagnostic(Diagnostic.Create(Descriptors.NotAConstantName, given.Syntax.GetLocation(),
            $"The name \"{name}\" is no element name: it is empty, padded with whitespace, or has '.' or '|'."));
    }

    /// <summary>The rule of each kind of problem the reader of specs reports. A behavior that cannot be read is a field that declares none.</summary>
    internal static DiagnosticDescriptor DescriptorOf(SpecProblemKind kind) => kind switch
    {
        SpecProblemKind.ScenarioNotReturned or SpecProblemKind.LinkNotReadable or SpecProblemKind.ScenarioNotOnlyOne
            => Descriptors.ScenarioNotReadable,
        SpecProblemKind.IllustratedNotField or SpecProblemKind.ActorNotField or SpecProblemKind.DeclarationNotStaticReadonlyField
            or SpecProblemKind.RuleWithoutBehavior or SpecProblemKind.BehaviorNotReadable => Descriptors.NotADeclaringField,
        SpecProblemKind.TextNotReadable => Descriptors.TextNotReadable,
        SpecProblemKind.BehaviorNotOneCall => Descriptors.BehaviorNotOneCall,
        SpecProblemKind.NotConstant => Descriptors.NotAConstantName,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "A kind of problem without a rule."),
    };
}
