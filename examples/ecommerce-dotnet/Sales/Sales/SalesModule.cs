using Microsoft.Extensions.DependencyInjection;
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
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales;

[Layer("Adapters")]
[TechnicalService]
public static class SalesModule
{
    public static IServiceCollection AddSales(this IServiceCollection services) => services
        .AddAdapters()
        .AddDomainServices()
        .AddValidators(typeof(SalesModule).Assembly)
        .AddUseCases();

    private static IServiceCollection AddAdapters(this IServiceCollection services) => services
        .AddSingleton<Clock, SystemClock>()
        .AddScoped<ClientRepository, SqlClientRepository>()
        .AddScoped<Order.Repository, SqlOrderRepository>()
        .AddScoped<PriceListRepository, SqlPriceListRepository>()
        .AddScoped<DiscountsRepository, SqlDiscountsRepository>()
        .AddScoped<SpecialOffersInForce, SqlSpecialOffersInForce>()
        .AddScoped<ExchangeRateProvider, ForexExchangeRateProvider>()
        .AddScoped<RiskManagementIntegration, RiskManagementIntegrationAdapter>()
        .AddScoped<PaymentsModule, PaymentsModuleAdapter>()
        .AddScoped<ProductsDeliveryModule, ProductsDeliveryModuleAdapter>()
        .AddScoped<OrderEventsOutbox, SqlOrderEventsOutbox>()
        .AddScoped<OnlineOrdering.OrderDetailsFinder, OnlineOrdering.SqlOrderDetailsFinder>()
        .AddScoped<WholesaleOrdering.OrderDetailsFinder, WholesaleOrdering.SqlOrderDetailsFinder>();

    private static IServiceCollection AddDomainServices(this IServiceCollection services) => services
        .AddScoped<Order.Factory>()
        .AddScoped<CalculatePrices>()
        .AddScoped<OfferModifiers>()
        .AddScoped<PriceChangesPolicies>()
        .AddScoped<AllowAnyPriceChanges>()
        .AddScoped<AllowPriceChangesIfTotalPriceIsNotHigher>();

    private static IServiceCollection AddUseCases(this IServiceCollection services) => services
        .AddBehaviorsOf(typeof(WholesaleOrderingService))
        .AddBehaviorsOf(typeof(OnlineOrderingService))
        .DecorateUseCasesOutermostFirst(typeof(ValidatingUseCase<,>), typeof(TransactionalUseCase<,>));
}
