using System;
using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Analyzers;

[TechnicalService]
internal static class SemanticModels
{
    /// <summary>
    /// The semantic model of a tree of the compilation, for the reader of specs: a spec names fields
    /// that other trees declare. A tree of another project has none, so a field declared there is read
    /// as declared outside the source, the same in the IDE, where projects reference compilations, as
    /// in a build, where they reference assemblies.
    /// </summary>
    [System.Diagnostics.CodeAnalysis.SuppressMessage("MicrosoftCodeAnalysisCorrectness", "RS1030:Do not invoke Compilation.GetSemanticModel() method within a diagnostic analyzer",
        Justification = "The reader of specs, shared with the C# parser, reads the field a spec names in the tree of this compilation that declares it. Each declaration is read once per compilation and cached by the reader.")]
    public static Func<SyntaxTree, SemanticModel?> Of(Compilation compilation) => tree =>
        compilation.ContainsSyntaxTree(tree) ? compilation.GetSemanticModel(tree) : null;
}
