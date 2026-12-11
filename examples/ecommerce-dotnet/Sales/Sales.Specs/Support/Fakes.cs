using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Time;

namespace MyCompany.ECommerce.Sales.Specs.Support;

// In-memory stand-ins for the infrastructure of Sales: databases, gateways, the clock.
// Nothing else of the application is replaced in tests.

internal sealed class InMemoryOrders : Order.Repository
{
    private readonly Dictionary<OrderId, Order> _orders = [];
    private readonly Dictionary<OrderId, OrderHeader> _headers = [];

    public Task<Order> GetBy(OrderId id) => Task.FromResult(_orders[id]);

    public Task Save(Order order)
    {
        _orders[order.Id] = order;
        return Task.CompletedTask;
    }

    public Task<OrderHeader> GetHeaderBy(OrderId id) => Task.FromResult(_headers[id]);

    public Task Save(OrderHeader header)
    {
        _headers[header.Id] = header;
        return Task.CompletedTask;
    }
}

internal sealed class DiscardingOutbox : OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent)
    {
    }
}

internal sealed class FixedClock : Clock
{
    public DateTime Now() => Sample.Today;
}

internal sealed class NoRiskLimits : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) =>
        Task.FromResult(new Money(1_000_000, Currency.PLN));
}

internal sealed class NormalClients : ClientRepository
{
    public Task<ClientStatus> GetStatusFor(ClientId clientId) => Task.FromResult(ClientStatus.Normal);
}

/// <summary>Every unit of every product costs 100 PLN.</summary>
internal sealed class FlatPriceList : PriceListRepository
{
    private static readonly Money UnitPrice = new(100, Currency.PLN);

    public Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount) =>
        Task.FromResult(UnitPrice * productAmount.Amount.Value);

    public Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(BasePrices.Of(productAmounts.Select(amount => new BasePrice(amount.ProductUnit, UnitPrice))));
}

internal sealed class NoDiscounts : DiscountsRepository
{
    public Task<ClientLevelDiscounts> GetFor(ClientId clientId) =>
        Task.FromResult(new ClientLevelDiscounts(new PercentageDiscount(Percentage.Of0), []));

    public Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(ProductLevelDiscounts.Of([]));
}

internal sealed class NoExchange : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => Task.FromResult(new ExchangeRate(currency, 1));
}
