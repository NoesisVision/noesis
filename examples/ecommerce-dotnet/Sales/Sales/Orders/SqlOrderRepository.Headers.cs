using Dapper;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class SqlOrderRepository
{
    [TechnicalService]
    private sealed class Headers(TransactionProvider transaction, CancellationProvider cancellation)
        : StateChangeRepository<OrderHeader, OrderId, OrderHeader.StateChanged, OrderHeaderRows>(transaction, cancellation)
    {
        protected override string RootTable => "order_headers";

        protected override string LoadSql => """
            select id, client_id as ClientId, sales_channel as SalesChannel, tax_id as TaxId, invoiced_name as InvoicedName,
                   version
            from order_headers where id = @Id;

            select id, author_id as AuthorId, added_on as AddedOn, modified_on as ModifiedOn, text
            from order_notes where order_id = @Id order by added_on, id;
            """;

        public Task<OrderHeader?> Find(OrderId id) => LoadById(id);

        protected override object IdParameter(OrderId id) => id.Value;

        protected override async Task<OrderHeaderRows?> ReadRows(SqlMapper.GridReader results)
        {
            var root = await results.ReadSingleOrDefaultAsync<OrderHeaderRow>();
            var notes = await results.ReadAsync<OrderNoteRow>();
            return root is null ? null : new OrderHeaderRows(root, notes.AsList());
        }

        protected override OrderHeader ToAggregate(OrderHeaderRows rows) => rows.ToHeader();

        protected override OrderHeaderRows Apply(OrderHeaderRows? rows, OrderHeader.StateChanged stateChange) =>
            OrderHeaderRows.Apply(rows, stateChange);

        protected override OrderHeaderRows WithVersion(OrderHeaderRows rows, int version) =>
            rows with { Root = rows.Root with { Version = version } };

        protected override Task Insert(OrderHeaderRows rows) => Execute(
            """
            insert into order_headers (id, client_id, sales_channel, tax_id, invoiced_name, version)
            values (@Id, @ClientId, @SalesChannel, @TaxId, @InvoicedName, @Version);

            insert into order_notes (order_id, id, author_id, added_on, modified_on, text)
            select @Id, note.*
            from unnest(@NotesId, @NotesAuthorId, @NotesAddedOn, @NotesModifiedOn, @NotesText) as note;
            """,
            new DynamicParameters(rows.Root).WithColumns("Notes", rows.Notes));

        protected override async Task<bool> UpdateIfVersionMatches(OrderHeaderRows tracked, OrderHeaderRows current)
        {
            var updatedRoots = await ExecuteScalar<int>(
                """
                with root as (
                    update order_headers set tax_id = @TaxId, invoiced_name = @InvoicedName, version = @Version
                    where id = @Id and version = @Version - 1
                    returning id
                ),
                removed as (
                    delete from order_notes as stored using root
                    where stored.order_id = root.id and stored.id = any(@RemovedNotesId)
                ),
                changed as (
                    update order_notes as stored set modified_on = note.modified_on, text = note.text
                    from root, unnest(@ChangedNotesId, @ChangedNotesModifiedOn, @ChangedNotesText) as note (id, modified_on, text)
                    where stored.order_id = root.id and stored.id = note.id
                ),
                added as (
                    insert into order_notes (order_id, id, author_id, added_on, modified_on, text)
                    select root.id, note.*
                    from root, unnest(@AddedNotesId, @AddedNotesAuthorId, @AddedNotesAddedOn,
                                      @AddedNotesModifiedOn, @AddedNotesText) as note
                )
                select count(*)::int from root;
                """,
                new DynamicParameters(current.Root).WithChanges(
                    "Notes",
                    CollectionChanges.Between(tracked.Notes, current.Notes, note => note.Id)));
            return updatedRoots == 1;
        }
    }
}
