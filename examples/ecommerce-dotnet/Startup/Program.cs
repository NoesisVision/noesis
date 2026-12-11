using MyCompany.ECommerce.Sales;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.Payments;
using MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using MyCompany.ECommerce.TechnicalStuff.Domain;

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

builder.Services.AddScoped<CreateOrderHandler>();
builder.Services.AddScoped<AddToOrderHandler>();
builder.Services.AddScoped<GetOfferHandler>();
builder.Services.AddScoped<ConfirmOfferHandler>();
builder.Services.AddScoped<PlaceOrderHandler>();

var app = builder.Build();

// Wholesale ordering API. A refusal of the domain is 422 Unprocessable Entity.
var wholesaleOrders = app.MapGroup("/wholesale/orders").AddEndpointFilter(async (context, next) =>
{
    try
    {
        return await next(context);
    }
    catch (DomainError)
    {
        return Results.UnprocessableEntity();
    }
});
wholesaleOrders.MapPost("", (CreateOrder command, CreateOrderHandler handler) => handler.Handle(command));
wholesaleOrders.MapPost("/items", (AddToOrder command, AddToOrderHandler handler) => handler.Handle(command));
wholesaleOrders.MapGet("/{orderId:guid}/offer", (Guid orderId, string currencyCode, GetOfferHandler handler) =>
    handler.Handle(new GetOffer(orderId, currencyCode)));
wholesaleOrders.MapPost("/offer-confirmations", (ConfirmOffer command, ConfirmOfferHandler handler) =>
    handler.Handle(command));
wholesaleOrders.MapPost("/placements", (PlaceOrder command, PlaceOrderHandler handler) => handler.Handle(command));

app.Run();
