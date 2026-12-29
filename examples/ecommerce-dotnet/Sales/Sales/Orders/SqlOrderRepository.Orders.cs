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
        : StateChangeRepository<Order, OrderId, Order.StateChanged, Order.Rows>(transaction, cancellation)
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
        private static readonly Statement UpdateOrder = BuildUpdate();
        private static readonly Statement SaveItems = BuildItemsSave();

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

        protected override async Task<Order.Rows?> ReadRows(SqlMapper.GridReader results)
        {
            var root = await results.ReadSingleOrDefaultAsync<OrderRow>();
            var items = await results.ReadAsync<OrderItemRow>();
            return root is null ? null : new Order.Rows(root, items.AsList());
        }

        protected override Order ToAggregate(Order.Rows rows) => rows.ToOrder();

        protected override Order.Rows ToRows(Order order, int version) => Order.Rows.From(order, version);

        protected override Task Insert(Order.Rows rows) =>
            Execute(InsertOrder, new DynamicParameters(rows.Root).WithColumns("Items", rows.Items));

        protected override async Task<bool> UpdateIfVersionMatches(Order.Rows tracked, Order.Rows current)
        {
            if (await Execute(UpdateOrder, current.Root) != 1)
                return false;

            var changes = CollectionChanges.Between(tracked.Items, current.Items, item => (item.ProductId, item.Unit));
            if (!changes.IsEmpty)
                await Execute(SaveItems, new DynamicParameters(new { current.Root.Id }).WithChanges("Items", changes));

            return true;
        }

        private static Statement BuildInsert()
        {
            var item = StoredItems.Unnest("Items", "item");
            return Batch(
                InsertInto(StoredOrders, StoredOrders.Row).Values(Row),
                InsertInto(StoredItems, StoredItems.Row).Select(Select(item.Columns).From(item)));
        }

        private static Statement BuildUpdate() => Update(StoredOrders)
            .Set(StoredOrders.PlacedOn, Row.PlacedOn)
            .Set(StoredOrders.Version, Row.Version)
            .Where(StoredOrders.Id == Row.Id && StoredOrders.Version == Row.Version - 1);

        private static Statement BuildItemsSave()
        {
            var changed = StoredItems.Unnest("ChangedItems", "changed_item");
            var added = StoredItems.Unnest("AddedItems", "added_item");
            return Batch(
                Update(StoredItems)
                    .Set(StoredItems.Amount, changed.Columns.Amount)
                    .Set(StoredItems.AgreedPrice, changed.Columns.AgreedPrice)
                    .Set(StoredItems.AgreedCurrency, changed.Columns.AgreedCurrency)
                    .Set(StoredItems.AgreementExpiresOn, changed.Columns.AgreementExpiresOn)
                    .From(changed)
                    .Where(StoredItems.OrderId == Row.Id
                        && StoredItems.ProductId == changed.Columns.ProductId
                        && StoredItems.Unit == changed.Columns.Unit),
                InsertInto(StoredItems, StoredItems.Row).Select(Select(added.Columns).From(added)));
        }
    }
}
