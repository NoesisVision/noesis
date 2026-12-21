namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public sealed record DocumentRows(DocumentRow Document, IReadOnlyList<SectionRow> Sections, IReadOnlyList<ParagraphRow> Paragraphs) : AggregateRows<Guid>
{
    public Guid Id => Document.Id;

    public int Version => Document.Version;
}
