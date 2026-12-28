global using System.Collections.Immutable;
global using NoesisVision.BddToolkit;
global using NoesisVision.TechToolkit;
global using NoesisVision.TechToolkit.Application;
global using Xunit;
global using AddProductRule = NoesisVision.BddToolkit.Rule<
    (
        MyCompany.ECommerce.Sales.Products.ProductAmount,
        MyCompany.ECommerce.Sales.Clients.ClientId,
        MyCompany.ECommerce.Sales.SalesChannels.SalesChannel,
        MyCompany.ECommerce.Sales.Pricing.CalculatePrices,
        MyCompany.ECommerce.Sales.ExchangeRates.ExchangeRateProvider
    ),
    System.Collections.Generic.IReadOnlyList<MyCompany.ECommerce.Sales.Orders.Order.StateChanged>>;
global using CalculatePriceRule = NoesisVision.BddToolkit.Rule<
    (
        MyCompany.ECommerce.Sales.Clients.ClientId,
        MyCompany.ECommerce.Sales.SalesChannels.SalesChannel,
        MyCompany.ECommerce.Sales.Products.ProductAmount,
        MyCompany.ECommerce.Sales.Commons.Currency
    ),
    MyCompany.ECommerce.Sales.Pricing.Quote>;
global using ConfirmPricesRule = NoesisVision.BddToolkit.Rule<
    (
        MyCompany.ECommerce.Sales.Pricing.Offer,
        MyCompany.ECommerce.Sales.ExchangeRates.ExchangeRate,
        MyCompany.ECommerce.Sales.Orders.PriceChanges.PriceChangesPolicy,
        NodaTime.Instant,
        NodaTime.Instant
    ),
    System.Collections.Generic.IReadOnlyList<MyCompany.ECommerce.Sales.Orders.Order.StateChanged>>;
global using PlaceRule = NoesisVision.BddToolkit.Rule<
    (
        NodaTime.Instant,
        MyCompany.ECommerce.Sales.ExchangeRates.ExchangeRateProvider
    ),
    System.Collections.Generic.IReadOnlyList<MyCompany.ECommerce.Sales.Orders.Order.StateChanged>>;
