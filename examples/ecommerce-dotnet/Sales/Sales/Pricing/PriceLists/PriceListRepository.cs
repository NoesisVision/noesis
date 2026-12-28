using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[Layer("Domain")]
[Repository]
public interface PriceListRepository
{
    Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount);
    Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts);
}
