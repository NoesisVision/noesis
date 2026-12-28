using Dapper;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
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
    private sealed class Orders(TransactionProvider transaction, CancellationProvider cancellation)
        : StateChangeRepository<Order, OrderId, Order.StateChanged, OrderRows>(transaction, cancellation)
    {
        private static readonly OrderRow.Table StoredOrders = new();
        private static readonly OrderItemRow.Table StoredItems = new();
        private static readonly OrderHeaderRow.Table StoredHeaders = new();
        private static readonly OrderRow.Columns Row = OrderRow.Parameters;

        private static readonly Statement LoadOrder = Batch(
            Select(StoredOrders.Row).From(StoredOrders).Where(StoredOrders.Id == Row.Id),
            Select(StoredItems.Row).From(StoredItems).Where(StoredItems.OrderId == Row.Id)
                .OrderBy(StoredItems.ProductId, StoredItems.Unit));

        private static readonly Statement LoadOrderWithClient = Batch(
            LoadOrder,
            Select(StoredHeaders.ClientId).From(StoredHeaders)
                .Where(StoredHeaders.Id == Row.Id && StoredHeaders.SalesChannel == OrderHeaderRow.Parameters.SalesChannel),
            Select(StoredOrders.Version).From(StoredOrders).Where(StoredOrders.Id == Row.Id));

        private static readonly Statement InsertOrder = BuildInsert();
        private static readonly DataChange UpdateRoot = BuildRootUpdate();
        private static readonly Statement UpdateOrder = BuildUpdate();

        protected override string RootTable => "orders";

        protected override string LoadSql => LoadOrder;

        public async Task<(Order Order, ClientId ClientId)?> FindWithClient(OrderId id, SalesChannel salesChannel)
        {
            Guid? clientId = null;
            var order = await Load(
                LoadOrderWithClient,
                new { Id = id.Value, SalesChannel = salesChannel.ToStoredName() },
                async results =>
                {
                    var rows = await ReadRows(results);
                    clientId = await results.ReadSingleOrDefaultAsync<Guid?>();
                    return rows;
                });
            return order is not null && clientId is Guid client ? (order, new ClientId(client)) : null;
        }

        protected override object IdParameter(OrderId id) => id.Value;

        protected override async Task<OrderRows?> ReadRows(SqlMapper.GridReader results)
        {
            var root = await results.ReadSingleOrDefaultAsync<OrderRow>();
            var items = await results.ReadAsync<OrderItemRow>();
            return root is null ? null : new OrderRows(root, items.AsList());
        }

        protected override Order ToAggregate(OrderRows rows) => rows.ToOrder();

        protected override OrderRows Apply(OrderRows? rows, Order.StateChanged stateChange) => OrderRows.Apply(rows, stateChange);

        protected override OrderRows WithVersion(OrderRows rows, int version) =>
            rows with { Root = rows.Root with { Version = version } };

        protected override Task Insert(OrderRows rows) =>
            Execute(InsertOrder, new DynamicParameters(rows.Root).WithColumns("Items", rows.Items));

        protected override async Task<bool> UpdateIfVersionMatches(OrderRows tracked, OrderRows current)
        {
            var changes = CollectionChanges.Between(tracked.Items, current.Items, item => (item.ProductId, item.Unit));
            if (changes.IsEmpty)
                return await Execute(UpdateRoot, current.Root) == 1;

            return await ExecuteScalar<int>(UpdateOrder, new DynamicParameters(current.Root).WithChanges("Items", changes)) == 1;
        }

        private static Statement BuildInsert()
        {
            var item = StoredItems.Unnest("Items", "item");
            return Batch(
                InsertInto(StoredOrders, StoredOrders.Row).Values(Row),
                InsertInto(StoredItems, StoredItems.Row).Select(Select(item.Columns).From(item)));
        }

        private static DataChange BuildRootUpdate() => Update(StoredOrders)
            .Set(StoredOrders.PlacedOn, Row.PlacedOn)
            .Set(StoredOrders.Version, Row.Version)
            .Where(StoredOrders.Id == Row.Id && StoredOrders.Version == Row.Version - 1);

        private static Statement BuildUpdate()
        {
            var root = Cte("root", UpdateRoot.Returning(new { StoredOrders.Id }));

            var changedItem = StoredItems.Unnest("ChangedItems", "changed_item");
            var changed = Cte("changed", Update(StoredItems)
                .Set(StoredItems.Amount, changedItem.Columns.Amount)
                .Set(StoredItems.AgreedPrice, changedItem.Columns.AgreedPrice)
                .Set(StoredItems.AgreedCurrency, changedItem.Columns.AgreedCurrency)
                .Set(StoredItems.AgreementExpiresOn, changedItem.Columns.AgreementExpiresOn)
                .From(root, changedItem)
                .Where(StoredItems.OrderId == root.Columns.Id
                    && StoredItems.ProductId == changedItem.Columns.ProductId
                    && StoredItems.Unit == changedItem.Columns.Unit));

            var addedItem = StoredItems.Unnest("AddedItems", "added_item");
            var added = Cte("added", InsertInto(StoredItems, StoredItems.Row)
                .Select(Select(addedItem.Columns).From(root, addedItem)));

            return With(root, changed, added).Select(Count().Cast<int>()).From(root);
        }
    }
}
