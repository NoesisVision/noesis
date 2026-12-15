using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Operations;
using Microsoft.CodeAnalysis.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// Reads the shape of specs: the fields that declare rules, manual processes, actors and
/// behaviors, and the methods that return a scenario. It knows the toolkit by its grammar
/// attributes and finds the parts of a call by parameter. A spec it cannot read is a
/// <see cref="SpecProblem"/> and is left out; a behavior it cannot resolve is null.
/// <para>
/// One set of netstandard2.0 source files, imported with Specs.props by the C# parser and the
/// toolkit's analyzers.
/// Safe to use from several threads. Reading a behavior never reads another field, so no chain
/// of fields, however it refers to itself, makes the reader recurse.
/// </para>
/// </summary>
/// <param name="semanticModelOf">The semantic model of a tree of the compilation or of a compilation it references; null for any other tree.</param>
[DomainService]
internal sealed class SpecShapeReader(SpecGrammar grammar, Func<SyntaxTree, SemanticModel?> semanticModelOf)
{
    private readonly ConcurrentDictionary<IFieldSymbol, FieldReading> _fields = new(SymbolEqualityComparer.Default);
    private readonly ConcurrentDictionary<IFieldSymbol, DeclarationShape?> _shapes = new(SymbolEqualityComparer.Default);

    /// <summary>The specs of one tree, read with its semantic model.</summary>
    public SpecShapes Read(SemanticModel model, CancellationToken cancellationToken)
    {
        var shapes = new SpecShapes();
        var scenarioMethods = new HashSet<IMethodSymbol>(SymbolEqualityComparer.Default);
        foreach (var invocation in model.SyntaxTree.GetRoot(cancellationToken).DescendantNodes().OfType<InvocationExpressionSyntax>())
        {
            if (model.GetSymbolInfo(invocation, cancellationToken).Symbol is not IMethodSymbol method) continue;
            var mark = grammar.MarkOf(method);
            if (IsDeclaration(mark))
            {
                if (ReadDeclaration(invocation, mark, model, shapes.Problems, cancellationToken) is { } declaration)
                    shapes.Declarations.Add(declaration);
            }
            else if (mark == GrammarMark.ScenarioStart && ReadScenario(invocation, model, shapes.Problems, cancellationToken) is { } scenario)
            {
                if (scenarioMethods.Add(scenario.Method))
                    shapes.Scenarios.Add(scenario);
                else
                    shapes.Problems.Add(new SpecProblem(SpecProblemKind.ScenarioNotOnlyOne, invocation.GetLocation(),
                        $"The test method {scenario.Method.Name} returns more than one scenario; only the first is read."));
            }
        }

        return shapes;
    }

    private DeclarationShape? ReadDeclaration(InvocationExpressionSyntax declares, GrammarMark mark, SemanticModel model, List<SpecProblem> problems, CancellationToken cancellationToken)
    {
        var links = Chain.From(declares);
        var top = links[links.Count - 1];
        if (FieldOf(top, model, cancellationToken) is not { } field)
        {
            problems.Add(new SpecProblem(SpecProblemKind.DeclarationNotStaticReadonlyField, top.GetLocation(),
                $"{(mark == GrammarMark.DeclaresActor ? "An" : "A")} {Noun(mark)} is not the initializer of a static readonly field, so it is not read."));
            return null;
        }

        if (model.GetOperation(declares, cancellationToken) is not IInvocationOperation call) return null;
        var element = mark switch
        {
            GrammarMark.DeclaresRule => DeclaredElement.Rule,
            GrammarMark.DeclaresManualProcess => DeclaredElement.ManualProcess,
            GrammarMark.DeclaresActor => DeclaredElement.Actor,
            _ => DeclaredElement.Behavior,
        };
        if (element == DeclaredElement.Behavior)
        {
            var method = BehaviorOfDeclaration(call, field, problems, out var subject);
            return new DeclarationShape(field, element, Sentence.FromIdentifier(field.Name), null, method, subject);
        }

        if (!NameOf(call, field.Name, Noun(mark), problems, out var name)) return null;
        if (element != DeclaredElement.Rule) return new DeclarationShape(field, element, name, null, null, null);

        if (RuleKindOf(call) is not { } kind)
        {
            problems.Add(new SpecProblem(SpecProblemKind.NotConstant, call.Syntax.GetLocation(),
                $"The kind of the rule {field.Name} is not a member of RuleKind, so the rule is not read."));
            return null;
        }

        var behavior = links.Count > 1 && model.GetOperation(links[1], cancellationToken) is IInvocationOperation @for
            ? @for.Arguments.FirstOrDefault(argument => argument.Parameter is { } parameter && grammar.IsBehavior(parameter.Type))
            : null;
        if (behavior is null)
        {
            problems.Add(new SpecProblem(SpecProblemKind.RuleWithoutBehavior, top.GetLocation(),
                $"The rule {field.Name} names no behavior, as in Bdd.Rule(kind).For(behavior), so it is not read."));
            return null;
        }

        var declared = BehaviorShapeAt(behavior.Value, problems, cancellationToken);
        return new DeclarationShape(field, element, name, kind, declared?.Behavior, declared?.Subject);
    }

    private ScenarioShape? ReadScenario(InvocationExpressionSyntax start, SemanticModel model, List<SpecProblem> problems, CancellationToken cancellationToken)
    {
        var links = Chain.From(start);
        var top = links[links.Count - 1];
        if (ReturningMethodOf(top, model, cancellationToken) is not { } method)
        {
            problems.Add(new SpecProblem(SpecProblemKind.ScenarioNotReturned, top.GetLocation(),
                "The scenario is not the value its test method returns, so it is not read."));
            return null;
        }

        if (model.GetOperation(start, cancellationToken) is not IInvocationOperation startCall
            || !NameOf(startCall, method.Name, "scenario", problems, out var name)) return null;
        if (links.Count < 2) return null;
        if (model.GetOperation(links[1], cancellationToken) is not IInvocationOperation illustrates
            || grammar.MarkOf(illustrates.TargetMethod) != GrammarMark.Illustrates || illustrates.Arguments.Length != 1)
        {
            problems.Add(LinkNotReadable(links[1]));
            return null;
        }

        var argument = illustrates.Arguments[0];
        var element = SymbolEqualityComparer.Default.Equals(argument.Parameter?.Type.OriginalDefinition, grammar.Rule) ? IllustratedElement.Rule : IllustratedElement.ManualProcess;
        var expected = element == IllustratedElement.Rule ? GrammarMark.DeclaresRule : GrammarMark.DeclaresManualProcess;
        if (DeclaredField(argument.Value, expected, cancellationToken) is not { } illustrated)
        {
            problems.Add(new SpecProblem(SpecProblemKind.IllustratedNotField, argument.Syntax.GetLocation(),
                "The rule or manual process of the scenario is not named by a static readonly field that declares it, so the scenario is not read."));
            return null;
        }

        var ruleBehavior = element == IllustratedElement.Rule ? ShapeOf(illustrated, cancellationToken)?.Behavior : null;
        var steps = new List<StepShape>();
        for (var i = 2; i < links.Count; i++)
        {
            if (model.GetOperation(links[i], cancellationToken) is not IInvocationOperation call)
            {
                problems.Add(LinkNotReadable(links[i]));
                return null;
            }

            var mark = grammar.MarkOf(call.TargetMethod);
            StepShapeKind kind;
            switch (mark)
            {
                case GrammarMark.Given: kind = StepShapeKind.Given; break;
                case GrammarMark.When: kind = StepShapeKind.When; break;
                case GrammarMark.Then: kind = StepShapeKind.Then; break;
                case GrammarMark.Same: kind = steps.Count > 0 ? steps[steps.Count - 1].Kind : StepShapeKind.Given; break;
                case GrammarMark.None when grammar.IsOfToolkit(call.TargetMethod): continue;
                default:
                    problems.Add(LinkNotReadable(links[i]));
                    return null;
            }

            if (ReadStep(links[i], call, kind, method, element == IllustratedElement.Rule ? ruleBehavior : null, problems, cancellationToken) is not { } step)
                return null;
            steps.Add(step);
        }

        return new ScenarioShape(method, name, element, illustrated, steps);
    }

    private StepShape? ReadStep(InvocationExpressionSyntax link, IInvocationOperation call, StepShapeKind kind, IMethodSymbol scenario, IMethodSymbol? ruleBehavior,
        List<SpecProblem> problems, CancellationToken cancellationToken)
    {
        string? text = null;
        IFieldSymbol? actor = null;
        IMethodSymbol? behavior = null;
        var namesBehavior = false;
        foreach (var argument in call.Arguments)
        {
            if (argument.Parameter is not { } parameter || argument.ArgumentKind == ArgumentKind.DefaultValue) continue;
            if (parameter.Name == "text")
            {
                text = StepText.Render(argument.Value, scenario, out var problem);
                if (text is null)
                {
                    problems.Add(new SpecProblem(SpecProblemKind.TextNotReadable, argument.Syntax.GetLocation(), problem!));
                    return null;
                }
            }
            else if (grammar.IsActor(parameter.Type))
            {
                actor = DeclaredField(argument.Value, GrammarMark.DeclaresActor, cancellationToken);
                if (actor is null)
                {
                    problems.Add(new SpecProblem(SpecProblemKind.ActorNotField, argument.Syntax.GetLocation(),
                        "The actor of the step is not named by a static readonly field that declares it, so the scenario is not read."));
                    return null;
                }
            }
            else if (grammar.IsBehavior(parameter.Type))
            {
                namesBehavior = true;
                behavior = BehaviorAt(argument.Value, problems, cancellationToken);
            }
        }

        if (!namesBehavior && kind == StepShapeKind.When) behavior = ruleBehavior;
        var location = Location.Create(link.SyntaxTree, TextSpan.FromBounds(Chain.NameOf(link).SpanStart, link.Span.End));
        return new StepShape(kind, text ?? "", actor, behavior, location);
    }

    /// <summary>
    /// The field a rule, manual process or actor is named by, when it declares one of the expected
    /// mark that can be read; a field declared outside the source is taken as it is.
    /// </summary>
    private IFieldSymbol? DeclaredField(IOperation value, GrammarMark expected, CancellationToken cancellationToken)
    {
        if (Operations.Unwrap(value) is not IFieldReferenceOperation { Field: var field }) return null;
        var reading = FieldOf(field, cancellationToken);
        if (!reading.InSource) return field;
        return reading.Mark == expected && ShapeOf(field, cancellationToken) is not null ? field : null;
    }

    /// <summary>The method a behavior names: a field initialized by <c>Bdd.Behavior</c>. Null when it is declared outside the source or cannot be read.</summary>
    private IMethodSymbol? BehaviorAt(IOperation value, List<SpecProblem> problems, CancellationToken cancellationToken) =>
        BehaviorShapeAt(value, problems, cancellationToken)?.Behavior;

    private DeclarationShape? BehaviorShapeAt(IOperation value, List<SpecProblem> problems, CancellationToken cancellationToken)
    {
        if (Operations.Unwrap(value) is not IFieldReferenceOperation reference)
        {
            problems.Add(new SpecProblem(SpecProblemKind.BehaviorNotReadable, value.Syntax.GetLocation(),
                "The behavior is not named by a static readonly field initialized by Bdd.Behavior, so it is unknown."));
            return null;
        }

        var reading = FieldOf(reference.Field, cancellationToken);
        if (!reading.InSource) return null;
        if (reading.Mark == GrammarMark.DeclaresBehavior) return ShapeOf(reference.Field, cancellationToken);
        problems.Add(new SpecProblem(SpecProblemKind.BehaviorNotReadable, value.Syntax.GetLocation(),
            $"The field {reference.Field.Name} is not initialized by Bdd.Behavior, so the behavior is unknown."));
        return null;
    }

    /// <summary>
    /// The behavior of a <c>Bdd.Behavior</c> call: the method of a method group, or the one method a
    /// lambda calls on its first parameter; and the type it runs on, the use case or that parameter.
    /// </summary>
    private static IMethodSymbol? BehaviorOfDeclaration(IInvocationOperation call, IFieldSymbol field, List<SpecProblem> problems, out ITypeSymbol? subject)
    {
        subject = null;
        var argument = call.Arguments.FirstOrDefault(each => each.Parameter?.Type.SpecialType != SpecialType.System_String);
        switch (Operations.Unwrap(argument?.Value))
        {
            case IMethodReferenceOperation reference:
                subject = reference.Method.ReturnType;
                return reference.Method;
            case IAnonymousFunctionOperation lambda:
                if (OneCallOn(lambda) is { } method)
                {
                    subject = lambda.Symbol.Parameters[0].Type;
                    return method;
                }
                problems.Add(new SpecProblem(SpecProblemKind.BehaviorNotOneCall, lambda.Syntax.GetLocation(),
                    $"The lambda of the behavior {field.Name} is not one call of a method on its first parameter, so the behavior is unknown."));
                return null;
            default:
                problems.Add(new SpecProblem(SpecProblemKind.BehaviorNotReadable, call.Syntax.GetLocation(),
                    $"The behavior {field.Name} is neither a method group of an application service nor a lambda on a building block, so it is unknown."));
                return null;
        }
    }

    private static IMethodSymbol? OneCallOn(IAnonymousFunctionOperation lambda)
    {
        var operations = lambda.Body.Operations.Where(operation => operation is not IReturnOperation { ReturnedValue: null, IsImplicit: true }).ToList();
        if (operations.Count != 1 || lambda.Symbol.Parameters.Length == 0) return null;
        var value = operations[0] switch
        {
            IReturnOperation @return => @return.ReturnedValue,
            IExpressionStatementOperation statement => statement.Operation,
            _ => null,
        };
        return Operations.Unwrap(value) is IInvocationOperation invocation
               && Operations.Unwrap(invocation.Instance) is IParameterReferenceOperation subject
               && SymbolEqualityComparer.Default.Equals(subject.Parameter, lambda.Symbol.Parameters[0])
            ? invocation.TargetMethod
            : null;
    }

    /// <summary>Where a field is declared and by which factory, found once whichever tree names it. Reads no shape.</summary>
    private FieldReading FieldOf(IFieldSymbol field, CancellationToken cancellationToken) =>
        _fields.GetOrAdd(field.OriginalDefinition, definition =>
        {
            var reference = definition.DeclaringSyntaxReferences.FirstOrDefault();
            if (reference is null || semanticModelOf(reference.SyntaxTree) is not { } model) return FieldReading.OutsideSource;
            var initializer = (reference.GetSyntax(cancellationToken) as VariableDeclaratorSyntax)?.Initializer?.Value;
            if (initializer is null || Chain.Innermost(initializer) is not { } innermost
                || model.GetSymbolInfo(innermost, cancellationToken).Symbol is not IMethodSymbol method) return FieldReading.NotDeclared;
            var mark = grammar.MarkOf(method);
            return IsDeclaration(mark) ? new FieldReading(true, mark, innermost, model) : FieldReading.NotDeclared;
        });

    /// <summary>The declaration of a field in the source, read once; null when it cannot be read, its problems reported where it is declared.</summary>
    public DeclarationShape? ShapeOf(IFieldSymbol field, CancellationToken cancellationToken) =>
        _shapes.GetOrAdd(field.OriginalDefinition, definition =>
        {
            var reading = FieldOf(definition, cancellationToken);
            return reading.Declares is null || reading.Model is null
                ? null
                : ReadDeclaration(reading.Declares, reading.Mark, reading.Model, [], cancellationToken);
        });

    private static bool IsDeclaration(GrammarMark mark) =>
        mark is GrammarMark.DeclaresRule or GrammarMark.DeclaresManualProcess or GrammarMark.DeclaresActor or GrammarMark.DeclaresBehavior;

    private static SpecProblem LinkNotReadable(InvocationExpressionSyntax link) =>
        new(SpecProblemKind.LinkNotReadable, link.GetLocation(),
            $"The call {Chain.NameOf(link)} is not a step of the BDD toolkit that compiles, so the scenario is not read.");

    private static IFieldSymbol? FieldOf(ExpressionSyntax top, SemanticModel model, CancellationToken cancellationToken) =>
        Chain.Outermost(top).Parent is EqualsValueClauseSyntax { Parent: VariableDeclaratorSyntax declarator }
        && declarator.Parent?.Parent is FieldDeclarationSyntax
        && model.GetDeclaredSymbol(declarator, cancellationToken) is IFieldSymbol { IsStatic: true, IsReadOnly: true } field
            ? field
            : null;

    private static IMethodSymbol? ReturningMethodOf(ExpressionSyntax top, SemanticModel model, CancellationToken cancellationToken)
    {
        var body = Chain.Outermost(top).Parent switch
        {
            ArrowExpressionClauseSyntax arrow => arrow.Parent,
            ReturnStatementSyntax statement => statement.Ancestors().FirstOrDefault(ancestor =>
                ancestor is MemberDeclarationSyntax or LocalFunctionStatementSyntax or AnonymousFunctionExpressionSyntax),
            _ => null,
        };
        return body is MethodDeclarationSyntax declaration && model.GetDeclaredSymbol(declaration, cancellationToken) is IMethodSymbol { ReturnsVoid: false } method
            ? method
            : null;
    }

    /// <summary>The given name, the argument of <c>name</c>, else the identifier as a sentence. False when the given name is not a constant.</summary>
    private static bool NameOf(IInvocationOperation call, string identifier, string what, List<SpecProblem> problems, out string name)
    {
        name = Sentence.FromIdentifier(identifier);
        var given = call.Arguments.FirstOrDefault(argument => argument.Parameter?.Name == "name" && argument.ArgumentKind != ArgumentKind.DefaultValue);
        if (given is null) return true;
        if (!given.Value.ConstantValue.HasValue)
        {
            problems.Add(new SpecProblem(SpecProblemKind.NotConstant, given.Syntax.GetLocation(),
                $"The given name is not a constant string, so the {what} is not read."));
            return false;
        }

        if (given.Value.ConstantValue.Value is string text) name = text;
        return true;
    }

    private string? RuleKindOf(IInvocationOperation call)
    {
        var kind = call.Arguments.FirstOrDefault(argument => argument.Parameter is { } parameter && SymbolEqualityComparer.Default.Equals(parameter.Type, grammar.RuleKind));
        if (kind is null) return null;
        if (Operations.Unwrap(kind.Value) is IFieldReferenceOperation { Field: { ContainingType.TypeKind: TypeKind.Enum } member }) return member.Name;
        return kind.Value.ConstantValue.HasValue
            ? grammar.RuleKind.GetMembers().OfType<IFieldSymbol>().FirstOrDefault(member => Equals(member.ConstantValue, kind.Value.ConstantValue.Value))?.Name
            : null;
    }

    private static string Noun(GrammarMark mark) => mark switch
    {
        GrammarMark.DeclaresRule => "rule",
        GrammarMark.DeclaresManualProcess => "manual process",
        GrammarMark.DeclaresActor => "actor",
        _ => "behavior",
    };
}
