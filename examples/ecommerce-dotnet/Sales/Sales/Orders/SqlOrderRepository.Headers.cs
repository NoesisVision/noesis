using Dapper;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Transactions;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class SqlOrderRepository
{
    [TechnicalService]
    private sealed class Headers(TransactionProvider transaction, CancellationProvider cancellation)
        : StateChangeRepository<OrderHeader, OrderId, OrderHeader.StateChanged, OrderHeader.Rows>(transaction, cancellation)
    {
        private static readonly OrderHeaderRow.Table StoredHeaders = new();
        private static readonly OrderNoteRow.Table StoredNotes = new();
        private static readonly OrderHeaderRow.Columns Row = OrderHeaderRow.Parameters;

        private static readonly Statement LoadHeader = Batch(
            Select(StoredHeaders.Row).From(StoredHeaders).Where(StoredHeaders.Id == Row.Id),
            Select(StoredNotes.Row).From(StoredNotes).Where(StoredNotes.OrderId == Row.Id)
                .OrderBy(StoredNotes.AddedOn, StoredNotes.Id));

        private static readonly Statement InsertHeader = BuildInsert();
        private static readonly Statement UpdateHeader = BuildUpdate();
        private static readonly Statement SaveNotes = BuildNotesSave();

        protected override string RootTable => "order_headers";

        protected override string LoadSql => LoadHeader;

        public Task<OrderHeader?> Find(OrderId id) => LoadById(id);

        protected override object IdParameter(OrderId id) => id.Value;

        protected override async Task<OrderHeader.Rows?> ReadRows(SqlMapper.GridReader results)
        {
            var root = await results.ReadSingleOrDefaultAsync<OrderHeaderRow>();
            var notes = await results.ReadAsync<OrderNoteRow>();
            return root is null ? null : new OrderHeader.Rows(root, notes.AsList());
        }

        protected override OrderHeader ToAggregate(OrderHeader.Rows rows) => rows.ToHeader();

        protected override OrderHeader.Rows ToRows(OrderHeader header, int version) => OrderHeader.Rows.From(header, version);

        protected override Task Insert(OrderHeader.Rows rows) =>
            Execute(InsertHeader, new DynamicParameters(rows.Root).WithColumns("Notes", rows.Notes));

        protected override async Task<bool> UpdateIfVersionMatches(OrderHeader.Rows tracked, OrderHeader.Rows current)
        {
            if (await Execute(UpdateHeader, current.Root) != 1)
                return false;

            var changes = CollectionChanges.Between(tracked.Notes, current.Notes, note => note.Id);
            if (!changes.IsEmpty)
                await Execute(SaveNotes, new DynamicParameters(new { current.Root.Id }).WithChanges("Notes", changes));

            return true;
        }

        private static Statement BuildInsert()
        {
            var note = StoredNotes.Unnest("Notes", "note");
            return Batch(
                InsertInto(StoredHeaders, StoredHeaders.Row).Values(Row),
                InsertInto(StoredNotes, StoredNotes.Row).Select(Select(note.Columns).From(note)));
        }

        private static Statement BuildUpdate() => Update(StoredHeaders)
            .Set(StoredHeaders.TaxId, Row.TaxId)
            .Set(StoredHeaders.InvoicedName, Row.InvoicedName)
            .Set(StoredHeaders.Version, Row.Version)
            .Where(StoredHeaders.Id == Row.Id && StoredHeaders.Version == Row.Version - 1);

        private static Statement BuildNotesSave()
        {
            var removed = ArrayParams<OrderNoteRow>("RemovedNotes");
            var changed = StoredNotes.Unnest("ChangedNotes", "changed_note");
            var added = StoredNotes.Unnest("AddedNotes", "added_note");
            return Batch(
                DeleteFrom(StoredNotes)
                    .Where(StoredNotes.OrderId == Row.Id && StoredNotes.Id == Any(removed.Of(note => note.Id))),
                Update(StoredNotes)
                    .Set(StoredNotes.ModifiedOn, changed.Columns.ModifiedOn)
                    .Set(StoredNotes.Text, changed.Columns.Text)
                    .From(changed)
                    .Where(StoredNotes.OrderId == Row.Id && StoredNotes.Id == changed.Columns.Id),
                InsertInto(StoredNotes, StoredNotes.Row).Select(Select(added.Columns).From(added)));
        }
    }
}
