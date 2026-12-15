using System.Collections.Concurrent;
using Microsoft.CodeAnalysis;
using Noesis.Parser.Model;

namespace Noesis.Parser.CSharp.Mapping;

internal sealed class ParseContext
{
    public ParseContext(Compilation compilation, string repositoryRoot, IReadOnlySet<string> sourceAssemblyNames)
    {
        Compilation = compilation;
        RepositoryRoot = repositoryRoot;
        SourceAssemblyNames = sourceAssemblyNames;
        Extensions = new ExtensionMembers();
        Ids = new SymbolIds(this);
        Types = new TypeRefs(this);
        Locations = new Locations(repositoryRoot);
        Annotations = new AnnotationMapper(this);
        Signatures = new SignatureMapper(this);
        Stubs = new StubCollector(this);
    }

    public Compilation Compilation { get; }
    public string RepositoryRoot { get; }
    public IReadOnlySet<string> SourceAssemblyNames { get; }
    public ExtensionMembers Extensions { get; }
    public StubCollector Stubs { get; }
    public SymbolIds Ids { get; }
    public TypeRefs Types { get; }
    public Locations Locations { get; }
    public AnnotationMapper Annotations { get; }
    public SignatureMapper Signatures { get; }

    public IAssemblySymbol OwnAssembly => Compilation.Assembly;

    private readonly ConcurrentDictionary<SyntaxTree, SemanticModel> _semanticModels = new();

    public SemanticModel SemanticModelOf(SyntaxTree tree) => _semanticModels.GetOrAdd(tree, key => Compilation.GetSemanticModel(key));

    public void ReleaseSemanticModelOf(SyntaxTree tree) => _semanticModels.TryRemove(tree, out _);

    public bool IsSourceAssembly(IAssemblySymbol assembly) =>
        SymbolEqualityComparer.Default.Equals(assembly, OwnAssembly) || SourceAssemblyNames.Contains(assembly.Name);

    public bool IsExternal(ISymbol symbol) =>
        symbol.ContainingAssembly is { } assembly && !IsSourceAssembly(assembly);
}
