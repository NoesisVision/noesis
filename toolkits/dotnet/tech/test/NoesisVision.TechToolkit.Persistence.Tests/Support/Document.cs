using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>An aggregate with two levels of child tables.</summary>
public sealed class Document(Guid id) : RootEntity<Guid>(id)
{
    public required string Title { get; set; }
    public List<Section> Sections { get; init; } = [];

    /// <summary>The whole state, to compare documents in assertions.</summary>
    public string Describe() =>
        $"{Title}: " + string.Join(" | ", Sections.Select(section =>
            $"{section.Number} {section.Heading} [{string.Join(", ", section.Paragraphs.Select(paragraph => $"{paragraph.Number}={paragraph.Text}"))}]"));
}
