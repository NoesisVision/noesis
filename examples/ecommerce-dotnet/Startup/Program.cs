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
using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Persistence.Transactions;
using OnlineOrderPlaced = MyCompany.ECommerce.Sales.OnlineOrdering.OrderPlaced;
using OnlinePlaceOrder = MyCompany.ECommerce.Sales.OnlineOrdering.PlaceOrder;
using OrderPlaced = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderPlaced;
using PlaceOrder = MyCompany.ECommerce.Sales.WholesaleOrdering.PlaceOrder;

var builder = WebApplication.CreateBuilder(args);

// The connection string is in ConnectionStrings:Database.
builder.AddTransactions("SalesDB");

builder.Services.AddSingleton<Clock, SystemClock>();
builder.Services.AddScoped<ClientRepository, SqlClientRepository>();
builder.Services.AddScoped<Order.Repository, SqlOrderRepository>();
builder.Services.AddScoped<PriceListRepository, SqlPriceListRepository>();
builder.Services.AddScoped<DiscountsRepository, SqlDiscountsRepository>();
builder.Services.AddScoped<SpecialOffersInForce, SqlSpecialOffersInForce>();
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
builder.Services.AddScoped<AllowPriceChangesIfTotalPriceIsNotHigher>();

builder.Services.AddBehaviorsOf(typeof(WholesaleOrderingService));
builder.Services.AddBehaviorsOf(typeof(OnlineOrderingService));
builder.Services.DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>));

var app = builder.Build();

var wholesaleOrders = app.MapGroup("/wholesale/orders").AddEndpointFilter(UseCaseEndpoints.Refusing<DomainError>);
wholesaleOrders.MapPost<CreateOrder, OrderCreated>("");
wholesaleOrders.MapPost<AddToOrder, AddedToOrder>("/items");
wholesaleOrders.MapGet("/{orderId:guid}/offer",
    (Guid orderId, string currencyCode, UseCase<GetOffer, OfferCalculated> calculateOffer) =>
        calculateOffer(new GetOffer(orderId, currencyCode)));
wholesaleOrders.MapPost<ConfirmOffer, OfferConfirmed>("/offer-confirmations");
wholesaleOrders.MapPost<PlaceOrder, OrderPlaced>("/placements");

var wholesale = app.MapGroup("/wholesale").AddEndpointFilter(UseCaseEndpoints.Refusing<DomainError>);
wholesale.MapGet("/quick-quotes",
    (Guid clientId, Guid productId, int amount, string unitCode, string currencyCode,
            UseCase<GetQuickQuote, QuickQuoteCalculated> calculateQuickQuote) =>
        calculateQuickQuote(new GetQuickQuote(clientId, productId, amount, unitCode, currencyCode)));

var onlineOrdering = app.MapGroup("/online").AddEndpointFilter(UseCaseEndpoints.Refusing<DomainError>);
onlineOrdering.MapPost<PriceCart, CartPriced>("/cart-pricings");
onlineOrdering.MapPost<OnlinePlaceOrder, OnlineOrderPlaced>("/orders");

app.Run();
