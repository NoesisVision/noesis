using NoesisVision.Annotations;
using NoesisVision.Annotations.Logical;

// One type excludes its whole namespace, and the sub-namespaces with it, within this project:
// the block CSharpSyntax.OtherProject declares in the same namespace is kept.
namespace CSharpSyntax.Projection.Exclusions.ExcludedByNamespace
{
    [ExcludeFromScan(ApplyOnNamespace = true)]
    [DomainService]
    public class ExcludesItsNamespace
    {
        public void BehaviorInExcludedNamespace() { }
    }

    [ValueObject]
    public record BlockInExcludedNamespace(int Value);
}

namespace CSharpSyntax.Projection.Exclusions.ExcludedByNamespace.SubNamespace
{
    [ValueObject]
    public record BlockInSubNamespaceOfExcluded(int Value);
}
