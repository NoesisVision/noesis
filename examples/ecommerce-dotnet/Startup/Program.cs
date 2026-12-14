using MyCompany.ECommerce.Monolith.Startup;
using MyCompany.ECommerce.Sales;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.Payments;
using MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.TechToolkit;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using OnlineOrderPlaced = MyCompany.ECommerce.Sales.OnlineOrdering.OrderPlaced;
using OnlinePlaceOrder = MyCompany.ECommerce.Sales.OnlineOrdering.PlaceOrder;
using OrderPlaced = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderPlaced;
using PlaceOrder = MyCompany.ECommerce.Sales.WholesaleOrdering.PlaceOrder;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<Clock, SystemClock>();
builder.Services.AddScoped<ClientRepository, SqlClientRepository>();
builder.Services.AddScoped<Order.Repository, SqlOrderRepository>();
builder.Services.AddScoped<PriceListRepository, SqlPriceListRepository>();
builder.Services.AddScoped<DiscountsRepository, SqlDiscountsRepository>();
builder.Services.AddScoped<ExchangeRateProvider, ForexExchangeRateProvider>();
builder.Services.AddScoped<RiskManagementIntegration, RiskManagementIntegrationAdapter>();
builder.Services.AddScoped<PaymentsModule, PaymentsModuleAdapter>();
builder.Services.AddScoped<ProductsDeliveryModule, ProductsDeliveryModuleAdapter>();
builder.Services.AddScoped<OrderEventsOutbox, SqlOrderEventsOutbox>();
builder.Services.AddScoped<
    MyCompany.ECommerce.Sales.OnlineOrdering.OrderDetailsFinder,
    MyCompany.ECommerce.Sales.OnlineOrdering.SqlOrderDetailsFinder>();
builder.Services.AddScoped<
    MyCompany.ECommerce.Sales.WholesaleOrdering.OrderDetailsFinder,
    MyCompany.ECommerce.Sales.WholesaleOrdering.SqlOrderDetailsFinder>();

builder.Services.AddScoped<Order.Factory>();
builder.Services.AddScoped<CalculatePrices>();
builder.Services.AddScoped<OfferModifiers>();
builder.Services.AddScoped<PriceChangesPolicies>();
builder.Services.AddScoped<AllowAnyPriceChanges>();
builder.Services.AddScoped<AllowPriceChangesIfTotalPriceIsLower>();

builder.Services.AddBehaviorsOf(typeof(WholesaleOrderingService));
builder.Services.AddBehaviorsOf(typeof(OnlineOrderingService));

var app = builder.Build();

// A behavior is injected into its endpoint, so a request creates only the dependencies of that behavior.
// A refusal of the domain is 422 Unprocessable Entity.
var wholesaleOrders = app.MapGroup("/wholesale/orders").AddEndpointFilter(RefusalAsUnprocessableEntity);
wholesaleOrders.MapPost<CreateOrder, OrderCreated>("");
wholesaleOrders.MapPost<AddToOrder, AddedToOrder>("/items");
wholesaleOrders.MapGet("/{orderId:guid}/offer",
    (Guid orderId, string currencyCode, UseCase<GetOffer, OfferCalculated> calculateOffer) =>
        calculateOffer(new GetOffer(orderId, currencyCode)));
wholesaleOrders.MapPost<ConfirmOffer, OfferConfirmed>("/offer-confirmations");
wholesaleOrders.MapPost<PlaceOrder, OrderPlaced>("/placements");

var onlineOrdering = app.MapGroup("/online").AddEndpointFilter(RefusalAsUnprocessableEntity);
onlineOrdering.MapPost<PriceCart, CartPriced>("/cart-pricings");
onlineOrdering.MapPost<OnlinePlaceOrder, OnlineOrderPlaced>("/orders");

app.Run();

static async ValueTask<object?> RefusalAsUnprocessableEntity(
    EndpointFilterInvocationContext context, EndpointFilterDelegate next)
{
    try
    {
        return await next(context);
    }
    catch (DomainError)
    {
        return Results.UnprocessableEntity();
    }
}
