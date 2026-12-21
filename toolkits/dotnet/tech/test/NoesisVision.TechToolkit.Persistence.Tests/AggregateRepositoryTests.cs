using Dapper;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class AggregateRepositoryTests(Postgres postgres) : IAsyncDisposable
{
    private readonly ServiceProvider _services = postgres.Services(services => services.AddScoped<DocumentRepository>());

    [Fact]
    public async Task An_added_aggregate_is_loaded_back_with_every_child_and_grandchild()
    {
        var document = NewDocument();
        await Save(scope => scope.Get<DocumentRepository>().Add(document));

        var loaded = await Load(document.Id);

        Assert.Equal(document.Describe(), loaded.Describe());
    }

    [Fact]
    public async Task An_aggregate_without_children_is_stored_and_loaded()
    {
        var document = new Document(Guid.NewGuid()) { Title = "Empty" };
        await Save(scope => scope.Get<DocumentRepository>().Add(document));

        var loaded = await Load(document.Id);

        Assert.Equal("Empty: ", loaded.Describe());
    }

    [Fact]
    public async Task A_save_writes_exactly_the_rows_that_changed_on_every_level()
    {
        var id = await Added();
        var before = await RowVersions(id);

        var expected = await Edit(id, document =>
        {
            document.Sections[1].Heading = "Second, renamed";
            document.Sections[0].Paragraphs[1] = document.Sections[0].Paragraphs[1] with { Text = "edited" };
            document.Sections[2].Paragraphs.RemoveAt(0);
            document.Sections[2].Paragraphs.Add(new Paragraph(4, "added"));
        });

        var after = await RowVersions(id);
        Assert.Equal(expected.Describe(), (await Load(id)).Describe());
        Assert.Equal(["P1.2", "P3.4", "S2"], Rewritten(before, after));
        Assert.Equal(["P3.1"], before.Keys.Except(after.Keys));
    }

    [Fact]
    public async Task A_change_of_the_root_alone_rewrites_no_child_row_and_increments_the_version()
    {
        var id = await Added();
        var before = await RowVersions(id);

        await Edit(id, document => document.Title = "Renamed");

        Assert.Empty(Rewritten(before, await RowVersions(id)));
        Assert.Equal(2, await Version(id));
    }

    [Fact]
    public async Task A_change_of_a_grandchild_alone_increments_the_version_and_rewrites_only_that_row()
    {
        var id = await Added();
        var before = await RowVersions(id);

        await Edit(id, document => document.Sections[2].Paragraphs[2] = new Paragraph(3, "only this"));

        Assert.Equal(["P3.3"], Rewritten(before, await RowVersions(id)));
        Assert.Equal(2, await Version(id));
    }

    [Fact]
    public async Task A_removed_child_takes_its_children_along()
    {
        var id = await Added();

        var expected = await Edit(id, document => document.Sections.RemoveAt(0));

        Assert.Equal(expected.Describe(), (await Load(id)).Describe());
        Assert.Equal(0, await postgres.Scalar<int>(
            "select count(*)::int from paragraphs where document_id = @id and section_number = 1", new { id }));
    }

    [Fact]
    public async Task A_new_child_and_its_children_are_added_in_the_same_save()
    {
        var id = await Added();

        var expected = await Edit(id, document => document.Sections.Add(new Section
        {
            Number = 4,
            Heading = "Fourth",
            Paragraphs = [new Paragraph(1, "a"), new Paragraph(2, "b")],
        }));

        Assert.Equal(expected.Describe(), (await Load(id)).Describe());
    }

    [Fact]
    public async Task A_child_removed_and_added_again_under_the_same_key_is_an_update()
    {
        var id = await Added();
        var before = await RowVersions(id);

        var expected = await Edit(id, document =>
        {
            document.Sections.RemoveAt(2);
            document.Sections.Add(new Section { Number = 3, Heading = "Third, again", Paragraphs = [new Paragraph(1, "new")] });
        });

        var after = await RowVersions(id);
        Assert.Equal(expected.Describe(), (await Load(id)).Describe());
        Assert.Equal(["P3.1", "S3"], Rewritten(before, after));
        Assert.Equal(["P3.2", "P3.3"], before.Keys.Except(after.Keys));
    }

    [Fact]
    public async Task A_refused_save_writes_no_row_on_any_level()
    {
        var id = await Added();
        await using var stale = _services.CreateAsyncScope();
        var documents = stale.Get<DocumentRepository>();
        var document = await stale.InUnitOfWork(async () => (await documents.Find(id))!);
        var concurrent = await Edit(id, other => other.Title = "Changed in between");
        var before = await RowVersions(id);

        document.Sections.RemoveAt(0);
        document.Sections[0].Heading = "Stale";
        document.Sections[1].Paragraphs.Add(new Paragraph(9, "stale"));
        document.Sections.Add(new Section { Number = 7, Heading = "Stale", Paragraphs = [new Paragraph(1, "stale")] });
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => stale.InUnitOfWork(() => documents.Update(document)));

        Assert.Equal(before, await RowVersions(id));
        Assert.Equal(concurrent.Describe(), (await Load(id)).Describe());
    }

    [Fact]
    public async Task A_load_that_overlaps_a_concurrent_save_returns_one_consistent_state()
    {
        var id = await Added();
        var pause = Random.Shared.NextInt64(1, int.MaxValue);
        await using var holder = await postgres.Open();
        await holder.ExecuteAsync("select pg_advisory_lock(@pause)", new { pause });

        // The load reads the root and waits. Meanwhile another request changes the document.
        await using var scope = _services.CreateAsyncScope();
        var paused = new DocumentRepository(scope.Get<TransactionProvider>(), scope.Get<CancellationProvider>()) { PauseAfterRoot = pause };
        var loading = scope.InUnitOfWork(() => paused.Find(id));
        await UntilWaitingForLock(pause);
        var changed = await Edit(id, document =>
        {
            document.Title = "Changed during the load";
            document.Sections.RemoveAt(1);
        });
        await holder.ExecuteAsync("select pg_advisory_unlock(@pause)", new { pause });

        var loaded = (await loading)!;

        // Without the second read of the version: the old title with the new sections.
        Assert.Equal(changed.Describe(), loaded.Describe());
        Assert.Equal(2, paused.VersionOf(loaded));
    }

    [Fact]
    public async Task A_removed_aggregate_takes_every_row_along()
    {
        var id = await Added();

        await Save(async scope =>
        {
            var documents = scope.Get<DocumentRepository>();
            await documents.Remove((await documents.Find(id))!);
        });

        Assert.Empty(await RowVersions(id));
        Assert.Null(await LoadOrNull(id));
    }

    [Fact]
    public async Task Random_edits_on_every_level_are_stored_exactly()
    {
        var random = new Random(2026_12_12);
        var id = await Added();
        var nextSection = 4;

        for (var round = 0; round < 40; round++)
        {
            var expected = await Edit(id, document =>
            {
                for (var edit = random.Next(1, 6); edit > 0; edit--)
                {
                    var sections = document.Sections;
                    var section = sections.Count == 0 ? null : sections[random.Next(sections.Count)];
                    switch (random.Next(7))
                    {
                        case 0:
                            document.Title = $"Title {round}.{edit}";
                            break;
                        case 1 when section is not null:
                            section.Heading = $"Heading {round}.{edit}";
                            break;
                        case 2 when section is not null:
                            sections.Remove(section);
                            break;
                        case 3 when section is { Paragraphs.Count: > 0 }:
                            var index = random.Next(section.Paragraphs.Count);
                            section.Paragraphs[index] = section.Paragraphs[index] with { Text = $"Text {round}.{edit}" };
                            break;
                        case 4 when section is { Paragraphs.Count: > 0 }:
                            section.Paragraphs.RemoveAt(random.Next(section.Paragraphs.Count));
                            break;
                        case 5 when section is not null:
                            section.Paragraphs.Add(new Paragraph((section.Paragraphs.LastOrDefault()?.Number ?? 0) + 1, $"Added {round}.{edit}"));
                            break;
                        default:
                            sections.Add(new Section { Number = nextSection++, Heading = $"Section {round}.{edit}", Paragraphs = [new Paragraph(1, "first")] });
                            break;
                    }
                }
            });

            Assert.Equal(expected.Describe(), (await Load(id)).Describe());
            Assert.Equal(round + 2, await Version(id));
        }
    }

    public ValueTask DisposeAsync() => _services.DisposeAsync();

    private static Document NewDocument() => new(Guid.NewGuid())
    {
        Title = "Document",
        Sections =
        [
            .. Enumerable.Range(1, 3).Select(number => new Section
            {
                Number = number,
                Heading = $"Section {number}",
                Paragraphs = [.. Enumerable.Range(1, 3).Select(paragraph => new Paragraph(paragraph, $"Paragraph {number}.{paragraph}"))],
            })
        ],
    };

    private async Task<Guid> Added()
    {
        var document = NewDocument();
        await Save(scope => scope.Get<DocumentRepository>().Add(document));

        return document.Id;
    }

    /// <summary>Changes the document in a scope of its own, like another request.</summary>
    private async Task<Document> Edit(Guid id, Action<Document> change)
    {
        Document document = null!;
        await Save(async scope =>
        {
            var documents = scope.Get<DocumentRepository>();
            document = (await documents.Find(id))!;
            change(document);
            await documents.Update(document);
        });

        return document;
    }

    private async Task Save(Func<AsyncServiceScope, Task> work)
    {
        await using var scope = _services.CreateAsyncScope();
        await scope.InUnitOfWork(() => work(scope));
    }

    private async Task<Document?> LoadOrNull(Guid id)
    {
        await using var scope = _services.CreateAsyncScope();

        return await scope.InUnitOfWork(() => scope.Get<DocumentRepository>().Find(id));
    }

    private async Task<Document> Load(Guid id) => await LoadOrNull(id) ?? throw new InvalidOperationException($"Document {id} is not stored.");

    private Task<int> Version(Guid id) => postgres.Scalar<int>("select version from documents where id = @id", new { id });

    /// <summary>
    /// The <c>xmin</c> of each child row, which changes on every write. S2 is section 2, P1.2 is paragraph 2 of section
    /// 1.
    /// </summary>
    private async Task<Dictionary<string, string>> RowVersions(Guid id)
    {
        var rows = await postgres.Query<(string Key, string Version)>(
            """
            select 'S' || number, xmin::text from sections where document_id = @id
            union all
            select 'P' || section_number || '.' || number, xmin::text from paragraphs where document_id = @id
            """,
            new { id });

        return rows.ToDictionary(row => row.Key, row => row.Version);
    }

    private static string[] Rewritten(Dictionary<string, string> before, Dictionary<string, string> after) =>
        [.. after.Where(row => !before.TryGetValue(row.Key, out var version) || version != row.Value).Select(row => row.Key).Order()];

    private async Task UntilWaitingForLock(long key)
    {
        for (var attempt = 0; attempt < 200; attempt++)
        {
            const string sql = "select exists (select from pg_locks where locktype = 'advisory' and objid = @key and not granted)";
            if (await postgres.Scalar<bool>(sql, new { key = (int)key }))
                return;

            await Task.Delay(25, TestContext.Current.CancellationToken);
        }

        throw new TimeoutException("The load did not start waiting for the lock.");
    }
}
