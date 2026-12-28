using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[Repository]
internal interface DiscountsRepository
{
    Task<ClientLevelDiscounts> GetFor(ClientId clientId);
    Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts);
}
