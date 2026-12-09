using MyCompany.ECommerce.Sales;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.Payments;
using MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Time;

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

var app = builder.Build();

app.Run();
