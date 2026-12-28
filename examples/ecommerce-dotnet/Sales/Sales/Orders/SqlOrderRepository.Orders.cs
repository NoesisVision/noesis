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
    private sealed class Orders(TransactionProvider transaction, CancellationProvider cancellation)
        : StateChangeRepository<Order, OrderId, Order.StateChanged, OrderRows>(transaction, cancellation)
    {
        protected override string RootTable => "orders";

        protected override string LoadSql => """
            select id, max_total_cost as MaxTotalCost, currency, placed_on as PlacedOn, version
            from orders where id = @Id;

            select product_id as ProductId, unit, amount, agreed_price as AgreedPrice, agreed_currency as AgreedCurrency,
                   agreement_expires_on as AgreementExpiresOn
            from order_items where order_id = @Id order by product_id, unit;
            """;

        public Task<Order?> Find(OrderId id) => LoadById(id);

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

        protected override Task Insert(OrderRows rows) => Execute(
            """
            insert into orders (id, max_total_cost, currency, placed_on, version)
            values (@Id, @MaxTotalCost, @Currency, @PlacedOn, @Version);

            insert into order_items (order_id, product_id, unit, amount, agreed_price, agreed_currency, agreement_expires_on)
            select @Id, item.*
            from unnest(@ItemsProductId, @ItemsUnit, @ItemsAmount,
                        @ItemsAgreedPrice, @ItemsAgreedCurrency, @ItemsAgreementExpiresOn) as item;
            """,
            new DynamicParameters(rows.Root).WithColumns("Items", rows.Items));

        protected override async Task<bool> UpdateIfVersionMatches(OrderRows tracked, OrderRows current)
        {
            var updatedRoots = await ExecuteScalar<int>(
                """
                with root as (
                    update orders set placed_on = @PlacedOn, version = @Version
                    where id = @Id and version = @Version - 1
                    returning id
                ),
                changed as (
                    update order_items as stored
                    set amount = item.amount, agreed_price = item.agreed_price, agreed_currency = item.agreed_currency,
                        agreement_expires_on = item.agreement_expires_on
                    from root, unnest(@ChangedItemsProductId, @ChangedItemsUnit, @ChangedItemsAmount,
                                      @ChangedItemsAgreedPrice, @ChangedItemsAgreedCurrency, @ChangedItemsAgreementExpiresOn)
                               as item (product_id, unit, amount, agreed_price, agreed_currency, agreement_expires_on)
                    where stored.order_id = root.id and stored.product_id = item.product_id and stored.unit = item.unit
                ),
                added as (
                    insert into order_items
                        (order_id, product_id, unit, amount, agreed_price, agreed_currency, agreement_expires_on)
                    select root.id, item.*
                    from root, unnest(@AddedItemsProductId, @AddedItemsUnit, @AddedItemsAmount,
                                      @AddedItemsAgreedPrice, @AddedItemsAgreedCurrency, @AddedItemsAgreementExpiresOn) as item
                )
                select count(*)::int from root;
                """,
                new DynamicParameters(current.Root).WithChanges(
                    "Items",
                    CollectionChanges.Between(tracked.Items, current.Items, item => (item.ProductId, item.Unit))));
            return updatedRoots == 1;
        }
    }
}
