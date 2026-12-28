using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class NoDiscounts : DiscountsRepository
{
    public Task<ClientLevelDiscounts> GetFor(ClientId clientId) =>
        Task.FromResult(new ClientLevelDiscounts(new PercentageDiscount(Percentage.Of0()), []));

    public Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(ProductLevelDiscounts.Of([]));
}
