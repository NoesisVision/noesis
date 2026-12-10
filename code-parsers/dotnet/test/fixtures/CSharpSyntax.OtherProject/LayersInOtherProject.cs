using NoesisVision.Annotations.Logical;

// This project has an assembly layer (AssemblyAnnotations.cs): direct beats namespace beats assembly.
namespace CSharpSyntax.OtherProject.Projection.Layers
{
    [DomainService]
    public class BlockUnderAssemblyLayer;

    // The same name as in CSharpSyntax: one layer.
    [Layer("Direct")]
    [DomainService]
    public class DirectBeatsAssemblyLayer;
}

namespace CSharpSyntax.OtherProject.Projection.Layers.WithNamespaceLayer
{
    [Layer("Namespace in other project", ApplyOnNamespace = true)]
    [DomainService]
    public class DeclaresNamespaceLayerInOtherProject;

    [DomainService]
    public class NamespaceBeatsAssemblyLayer;

    [Layer("Direct")]
    [DomainService]
    public class DirectBeatsNamespaceAndAssemblyLayer;
}

// Namespaces CSharpSyntax declares too; a namespace layer stays within its project.
namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject
{
    [DomainService]
    public class OtherProjectBlockOutsideMainProjectsNamespaceLayer;
}

namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject.SubNamespace
{
    [DomainService]
    public class OtherProjectBlockInSubNamespaceOutsideMainProjectsNamespaceLayer;
}

namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromOtherProject
{
    [Layer("Namespace of other project", ApplyOnNamespace = true)]
    [DomainService]
    public class DeclaresNamespaceLayerForOtherProjectOnly;

    [DomainService]
    public class OtherProjectBlockUnderItsNamespaceLayer;
}
