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
        private static readonly DataChange UpdateRoot = BuildRootUpdate();
        private static readonly Statement UpdateHeader = BuildUpdate();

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
            var changes = CollectionChanges.Between(tracked.Notes, current.Notes, note => note.Id);
            if (changes.IsEmpty)
                return await Execute(UpdateRoot, current.Root) == 1;

            return await ExecuteScalar<int>(UpdateHeader, new DynamicParameters(current.Root).WithChanges("Notes", changes)) == 1;
        }

        private static Statement BuildInsert()
        {
            var note = StoredNotes.Unnest("Notes", "note");
            return Batch(
                InsertInto(StoredHeaders, StoredHeaders.Row).Values(Row),
                InsertInto(StoredNotes, StoredNotes.Row).Select(Select(note.Columns).From(note)));
        }

        private static DataChange BuildRootUpdate() => Update(StoredHeaders)
            .Set(StoredHeaders.TaxId, Row.TaxId)
            .Set(StoredHeaders.InvoicedName, Row.InvoicedName)
            .Set(StoredHeaders.Version, Row.Version)
            .Where(StoredHeaders.Id == Row.Id && StoredHeaders.Version == Row.Version - 1);

        private static Statement BuildUpdate()
        {
            var root = Cte("root", UpdateRoot.Returning(new { StoredHeaders.Id }));

            var removedNotes = ArrayParams<OrderNoteRow>("RemovedNotes");
            var removed = Cte("removed", DeleteFrom(StoredNotes).Using(root)
                .Where(StoredNotes.OrderId == root.Columns.Id && StoredNotes.Id == Any(removedNotes.Of(note => note.Id))));

            var changedNote = StoredNotes.Unnest("ChangedNotes", "changed_note");
            var changed = Cte("changed", Update(StoredNotes)
                .Set(StoredNotes.ModifiedOn, changedNote.Columns.ModifiedOn)
                .Set(StoredNotes.Text, changedNote.Columns.Text)
                .From(root, changedNote)
                .Where(StoredNotes.OrderId == root.Columns.Id && StoredNotes.Id == changedNote.Columns.Id));

            var addedNote = StoredNotes.Unnest("AddedNotes", "added_note");
            var added = Cte("added", InsertInto(StoredNotes, StoredNotes.Row)
                .Select(Select(addedNote.Columns).From(root, addedNote)));

            return With(root, removed, changed, added).Select(Count().Cast<int>()).From(root);
        }
    }
}
