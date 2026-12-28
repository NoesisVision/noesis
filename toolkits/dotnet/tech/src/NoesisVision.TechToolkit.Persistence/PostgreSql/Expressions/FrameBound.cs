using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>Where the frame of a window starts or ends.</summary>
[ValueObject]
public sealed class FrameBound
{
    internal FrameBound(string text) => Text = text;

    internal string Text { get; }
}
