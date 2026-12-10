using NoesisVision.Annotations.Logical;

// CSharpSyntax excludes this namespace with [ExcludeFromScan(ApplyOnNamespace = true)];
// a namespace exclusion stays within its project, so this block is kept.
namespace CSharpSyntax.Projection.Exclusions.ExcludedByNamespace;

[DomainService]
public class OtherProjectBlockInNamespaceExcludedByMainProjectIsKept;
