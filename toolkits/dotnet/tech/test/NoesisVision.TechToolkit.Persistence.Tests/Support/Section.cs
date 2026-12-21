namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public sealed class Section
{
    public required int Number { get; init; }
    public required string Heading { get; set; }
    public List<Paragraph> Paragraphs { get; init; } = [];
}
