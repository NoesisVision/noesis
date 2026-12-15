using Noesis.Parser.Model;

namespace Noesis.Parser.CSharp.Mapping;

internal sealed record RefContext(bool ForId, NodeId? ExtensionMemberOwner)
{
    public static readonly RefContext Id = new(true, null);
    public static readonly RefContext Node = new(false, null);
}