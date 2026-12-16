using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlDiscountsRepository : DiscountsRepository
{
    public Task<ClientLevelDiscounts> GetFor(ClientId clientId) => throw new NotImplementedException();

    public Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts) =>
        throw new NotImplementedException();
}
