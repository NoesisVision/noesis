using NoesisVision.Annotations;
using NoesisVision.Annotations.Logical;

// Layers by priority: direct (own type, else the nearest enclosing type), then namespace
// (nearest up the tree, same project only), then assembly. This project has no assembly
// layer; CSharpSyntax.OtherProject has one. Nothing is inherited from a base type.
namespace CSharpSyntax.Projection.Layers
{
    [DomainService]
    public class BlockInNoLayer;

    [Layer("Direct")]
    [DomainService]
    public class BlockWithDirectLayer
    {
        [ValueObject]
        public record NestedTakesOuterLayer(int Value);

        [Layer("Nested own")]
        [ValueObject]
        public record NestedWithOwnLayer(int Value);
    }

    [DomainService]
    public class DerivedFromBlockWithDirectLayerIsInNoLayer : BlockWithDirectLayer;

    [Layer("Direct")]
    [ValueObject]
    public struct StructBlockWithDirectLayer
    {
        public int Value;
    }

    [Layer("Delegate layer")]
    [InAdapter]
    public delegate void DelegateBlockWithDirectLayer();

    [Layer("Outer that is no block")]
    public class OuterWithLayerThatIsNoBlock
    {
        public class MiddleWithoutLayer
        {
            [ValueObject]
            public record DeeplyNestedTakesOuterLayerThroughMiddleWithoutLayer(int Value);
        }
    }

    [Layer("Farther outer")]
    [DomainService]
    public class OuterWithFartherLayer
    {
        [Layer("Nearer outer")]
        public class MiddleWithNearerLayer
        {
            [ValueObject]
            public record NestedTakesNearerOfTwoOuterLayers(int Value);
        }
    }

    // No block is in this layer, so it is not written.
    [Layer("Layer that reaches no block")]
    public class TypeThatIsNoBlockWithLayerThatReachesNoBlock;
}

namespace CSharpSyntax.Projection.Layers.WithNamespaceLayer
{
    [Layer("Namespace", ApplyOnNamespace = true)]
    [DomainService]
    public class DeclaresNamespaceLayer
    {
        [ValueObject]
        public record NestedUnderNamespaceLayer(int Value);
    }

    [DomainService]
    public class BlockUnderNamespaceLayer;

    // The same name as BlockWithDirectLayer's and as in the other project: one layer.
    [Layer("Direct")]
    [DomainService]
    public class DirectBeatsNamespaceLayer
    {
        [ValueObject]
        public record NestedTakesOuterDirectLayerBeforeNamespaceLayer(int Value);
    }
}

namespace CSharpSyntax.Projection.Layers.WithNamespaceLayer.SubNamespace
{
    [DomainService]
    public class BlockInSubNamespaceUnderNamespaceLayer;
}

namespace CSharpSyntax.Projection.Layers.WithNamespaceLayer.WithNearerNamespaceLayer
{
    [Layer("Nearer namespace", ApplyOnNamespace = true)]
    public class NearerNamespaceLayerMarkerThatIsNoBlock;

    [DomainService]
    public class BlockUnderNearerNamespaceLayer;
}

// The name only starts like the namespace with the layer.
namespace CSharpSyntax.Projection.Layers.WithNamespaceLayerButSibling
{
    [DomainService]
    public class BlockInSiblingWithSamePrefixIsInNoLayer;
}

namespace CSharpSyntax.Projection.Layers.ConflictingNamespaceLayers
{
    [Layer("First namespace layer", ApplyOnNamespace = true)]
    [DomainService]
    public class AFirstDeclaresNamespaceLayer;

    [Layer("Second namespace layer", ApplyOnNamespace = true)]
    [DomainService]
    public class BSecondDeclaresNamespaceLayer
    {
        [ValueObject]
        public record NestedInLosingDeclarerTakesWinningNamespaceLayer(int Value);
    }

    [DomainService]
    public class CBlockUnderConflictingNamespaceLayers;
}

// Two types name the same namespace layer: no conflict, no diagnostic.
namespace CSharpSyntax.Projection.Layers.SameNamespaceLayerTwice
{
    [Layer("Namespace layer named twice", ApplyOnNamespace = true)]
    [DomainService]
    public class AFirstNamesTheNamespaceLayer;

    [Layer("Namespace layer named twice", ApplyOnNamespace = true)]
    [DomainService]
    public class BSecondNamesTheSameNamespaceLayer;
}

// An excluded type declares nothing: its namespace layer does not count.
namespace CSharpSyntax.Projection.Layers.NamespaceLayerOfExcludedType
{
    [ExcludeFromScan]
    [Layer("Namespace layer of excluded type", ApplyOnNamespace = true)]
    [DomainService]
    public class ExcludedTypeDeclaresNamespaceLayer;

    [DomainService]
    public class BlockUnderNamespaceLayerOfExcludedTypeIsInNoLayer;
}

// A namespace layer reaches only the blocks of its own project: the blocks
// CSharpSyntax.OtherProject declares in this namespace fall to their assembly layer.
namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject
{
    [Layer("Namespace of main project", ApplyOnNamespace = true)]
    [DomainService]
    public class DeclaresNamespaceLayerInMainProject;

    [DomainService]
    public class MainProjectBlockUnderItsNamespaceLayer;
}

namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject.SubNamespace
{
    [DomainService]
    public class MainProjectBlockInSubNamespaceUnderItsNamespaceLayer;
}

// The namespace layer is declared in CSharpSyntax.OtherProject: these blocks get no layer.
namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromOtherProject
{
    [DomainService]
    public class MainProjectBlockOutsideOtherProjectsNamespaceLayer;
}

namespace CSharpSyntax.Projection.Layers.NamespaceLayerFromOtherProject.SubNamespace
{
    [DomainService]
    public class MainProjectBlockInSubNamespaceOutsideOtherProjectsNamespaceLayer;
}

// ApplyOnNamespace on a nested type is ignored whole, with a warning: it names a layer
// neither for the namespace nor for the nested type.
namespace CSharpSyntax.Projection.Layers.NamespaceLayerOnNestedType
{
    [DomainService]
    public class OuterOfNestedNamespaceLayerDeclarer
    {
        [Layer("Namespace layer of nested type", ApplyOnNamespace = true)]
        [ValueObject]
        public record NestedDeclaresNamespaceLayer(int Value);
    }

    [DomainService]
    public class BlockBesideNestedNamespaceLayerDeclarerIsInNoLayer;
}
