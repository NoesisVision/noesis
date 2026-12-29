using Dapper;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>A repository of an aggregate with child tables.</summary>
public sealed class DocumentRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : TrackingRepository<Document, Guid, DocumentRows>(transaction, cancellation)
{
    /// <summary>
    /// Makes the load wait for this advisory lock after it reads the root, so that a test can change the document
    /// meanwhile.
    /// </summary>
    public long? PauseAfterRoot { get; init; }

    public Task<Document?> Find(Guid id) => LoadById(id);

    protected override string RootTable => "documents";

    protected override string LoadSql => $"""
        select id, title, version from documents where id = @Id;
        {(PauseAfterRoot is { } key ? $"select 1 from (select pg_advisory_xact_lock_shared({key})) as pause;" : "")}
        select number, heading from sections where document_id = @Id order by number;
        select section_number, number, text from paragraphs where document_id = @Id order by section_number, number;
        """;

    protected override async Task<DocumentRows?> ReadRows(SqlMapper.GridReader results)
    {
        var document = await results.ReadSingleOrDefaultAsync<DocumentRow>();
        if (PauseAfterRoot is not null)
            await results.ReadAsync<int>();
        var sections = await results.ReadAsync<SectionRow>();
        var paragraphs = await results.ReadAsync<ParagraphRow>();

        return document is null ? null : new DocumentRows(document, sections.AsList(), paragraphs.AsList());
    }

    protected override Task Insert(DocumentRows rows) => Execute(
        """
        insert into documents (id, title, version) values (@Id, @Title, @Version);

        insert into sections (document_id, number, heading)
        select @Id, section.number, section.heading
        from unnest(@SectionsNumber, @SectionsHeading) as section (number, heading);

        insert into paragraphs (document_id, section_number, number, text)
        select @Id, paragraph.section_number, paragraph.number, paragraph.text
        from unnest(@ParagraphsSectionNumber, @ParagraphsNumber, @ParagraphsText) as paragraph (section_number, number, text);
        """,
        new DynamicParameters(rows.Document)
            .WithColumns("Sections", rows.Sections)
            .WithColumns("Paragraphs", rows.Paragraphs));

    protected override async Task<bool> UpdateIfVersionMatches(DocumentRows tracked, DocumentRows current)
    {
        if (await Execute("update documents set title = @Title, version = @Version where id = @Id and version = @Version - 1", current.Document) != 1)
            return false;

        var sections = CollectionChanges.Between(tracked.Sections, current.Sections, section => section.Number);
        var paragraphs = CollectionChanges.Between(tracked.Paragraphs, current.Paragraphs,
            paragraph => (paragraph.SectionNumber, paragraph.Number));
        if (!sections.IsEmpty || !paragraphs.IsEmpty)
        {
            await Execute(SaveChildrenSql, new DynamicParameters(new { current.Document.Id })
                .WithChanges("Sections", sections)
                .WithChanges("Paragraphs", paragraphs));
        }

        return true;
    }

    protected override async Task<bool> DeleteIfVersionMatches(DocumentRows tracked) =>
        await Execute("delete from documents where id = @Id and version = @Version", tracked.Document) == 1;

    protected override DocumentRows ToRows(Document document, int version) => new(
        new DocumentRow(document.Id, document.Title, version),
        [.. document.Sections.Select(section => new SectionRow(section.Number, section.Heading))],
        [
            .. document.Sections.SelectMany(section => section.Paragraphs.Select(paragraph =>
                new ParagraphRow(section.Number, paragraph.Number, paragraph.Text)))
        ]);

    protected override Document ToAggregate(DocumentRows rows)
    {
        var paragraphs = rows.Paragraphs.ToLookup(paragraph => paragraph.SectionNumber);

        return new Document(rows.Document.Id)
        {
            Title = rows.Document.Title,
            Sections =
            [
                .. rows.Sections.Select(section => new Section
                {
                    Number = section.Number,
                    Heading = section.Heading,
                    Paragraphs = [.. paragraphs[section.Number].Select(paragraph => new Paragraph(paragraph.Number, paragraph.Text))],
                })
            ],
        };
    }

    // Children are removed before their parents and added after them.
    private const string SaveChildrenSql = """
        delete from paragraphs as stored
        using unnest(@RemovedParagraphsSectionNumber, @RemovedParagraphsNumber) as gone (section_number, number)
        where stored.document_id = @Id and stored.section_number = gone.section_number and stored.number = gone.number;

        delete from sections where document_id = @Id and number = any(@RemovedSectionsNumber);

        update sections as stored set heading = section.heading
        from unnest(@ChangedSectionsNumber, @ChangedSectionsHeading) as section (number, heading)
        where stored.document_id = @Id and stored.number = section.number;

        update paragraphs as stored set text = paragraph.text
        from unnest(@ChangedParagraphsSectionNumber, @ChangedParagraphsNumber, @ChangedParagraphsText)
             as paragraph (section_number, number, text)
        where stored.document_id = @Id and stored.section_number = paragraph.section_number and stored.number = paragraph.number;

        insert into sections (document_id, number, heading)
        select @Id, section.number, section.heading
        from unnest(@AddedSectionsNumber, @AddedSectionsHeading) as section (number, heading);

        insert into paragraphs (document_id, section_number, number, text)
        select @Id, paragraph.section_number, paragraph.number, paragraph.text
        from unnest(@AddedParagraphsSectionNumber, @AddedParagraphsNumber, @AddedParagraphsText)
             as paragraph (section_number, number, text);
        """;
}
