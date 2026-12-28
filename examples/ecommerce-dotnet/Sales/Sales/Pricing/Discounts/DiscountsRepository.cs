using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[Repository]
public interface DiscountsRepository
{
    Task<ClientLevelDiscounts> GetFor(ClientId clientId);
    Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts);
}
