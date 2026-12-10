using NoesisVision.Annotations.Logical;

[assembly: Library("Named library")]

namespace CSharpSyntax.TransitiveLibrary;

// CSharpSyntax.OtherProject references this project privately: CSharpSyntax reaches it only through OtherProject.
[DomainService]
public class BlockInTransitiveLibrary;
