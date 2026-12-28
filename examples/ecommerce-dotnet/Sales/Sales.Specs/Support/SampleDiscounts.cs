using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>The client discounts of one client and the product discounts, as a scenario gives them; none until then.</summary>
internal sealed class SampleDiscounts : DiscountsRepository
{
    private Percentage _clientDiscount = Percentage.Of0();
    private readonly List<ProductDiscount> _clientDiscountsOnProducts = [];
    private readonly List<ProductDiscount> _productDiscounts = [];

    public void GiveClient(Percentage discount) => _clientDiscount = discount;

    public void GiveClient(Percentage discount, ProductUnit productUnit) =>
        _clientDiscountsOnProducts.Add(new ProductDiscount(productUnit, new PercentageDiscount(discount)));

    public void Give(Percentage discount, ProductUnit productUnit) =>
        _productDiscounts.Add(new ProductDiscount(productUnit, new PercentageDiscount(discount)));

    public void Give(Money discount, ProductUnit productUnit) =>
        _productDiscounts.Add(new ProductDiscount(productUnit, new ValueDiscount(discount)));

    public Task<ClientLevelDiscounts> GetFor(ClientId clientId) =>
        Task.FromResult(new ClientLevelDiscounts(new PercentageDiscount(_clientDiscount), _clientDiscountsOnProducts));

    public Task<ProductLevelDiscounts> GetFor(ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(ProductLevelDiscounts.Of(_productDiscounts));
}
