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
        const string sql = """
            with root as (
                update documents set title = @Title, version = @Version
                where id = @Id and version = @Version - 1
                returning id
            ),
            removed_paragraphs as (
                delete from paragraphs as stored
                using root, unnest(@RemovedParagraphsSectionNumber, @RemovedParagraphsNumber) as gone (section_number, number)
                where stored.document_id = root.id and stored.section_number = gone.section_number and stored.number = gone.number
            ),
            removed_sections as (
                delete from sections as stored
                using root
                where stored.document_id = root.id and stored.number = any(@RemovedSectionsNumber)
            ),
            changed_sections as (
                update sections as stored
                set heading = section.heading
                from root, unnest(@ChangedSectionsNumber, @ChangedSectionsHeading) as section (number, heading)
                where stored.document_id = root.id and stored.number = section.number
            ),
            changed_paragraphs as (
                update paragraphs as stored
                set text = paragraph.text
                from root, unnest(@ChangedParagraphsSectionNumber, @ChangedParagraphsNumber, @ChangedParagraphsText)
                           as paragraph (section_number, number, text)
                where stored.document_id = root.id and stored.section_number = paragraph.section_number and stored.number = paragraph.number
            ),
            added_sections as (
                insert into sections (document_id, number, heading)
                select root.id, section.number, section.heading
                from root, unnest(@AddedSectionsNumber, @AddedSectionsHeading) as section (number, heading)
            ),
            added_paragraphs as (
                insert into paragraphs (document_id, section_number, number, text)
                select root.id, paragraph.section_number, paragraph.number, paragraph.text
                from root, unnest(@AddedParagraphsSectionNumber, @AddedParagraphsNumber, @AddedParagraphsText)
                           as paragraph (section_number, number, text)
            )
            select count(*)::int from root;
            """;

        var parameters = new DynamicParameters(current.Document)
            .WithChanges("Sections", CollectionChanges.Between(tracked.Sections, current.Sections, section => section.Number))
            .WithChanges("Paragraphs", CollectionChanges.Between(tracked.Paragraphs, current.Paragraphs,
                paragraph => (paragraph.SectionNumber, paragraph.Number)));

        return await ExecuteScalar<int>(sql, parameters) == 1;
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
}
