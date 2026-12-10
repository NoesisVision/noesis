using NoesisVision.Annotations.Logical;

namespace CSharpSyntax.UnreferencedExecutable;

// An executable with neither [assembly: Library] nor [assembly: DeployableUnit], referenced by nobody.
[DomainService]
public class BlockInProjectThatIsNeitherLibraryNorUnit;

public static class EntryPointOfUnreferencedExecutable
{
    public static void Main() { }
}
