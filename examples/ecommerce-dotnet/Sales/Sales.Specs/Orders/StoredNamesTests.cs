using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>The names are in the rows of the database already, so a renamed member of an enum must not change them.</summary>
public sealed class StoredNamesTests
{
    [Fact]
    public void CurrenciesKeepTheirStoredNames()
    {
        string[] names = [.. Enum.GetValues<Currency>().Select(currency => currency.ToStoredName())];

        Assert.Equal(["PLN", "USD", "EUR"], names);
        Assert.Equal(Enum.GetValues<Currency>(), names.Select(StoredNames.ToCurrency));
    }

    [Fact]
    public void UnitsOfAmountsKeepTheirStoredNames()
    {
        string[] names = [.. Enum.GetValues<AmountUnit>().Select(unit => unit.ToStoredName())];

        Assert.Equal(["Unit", "Box", "Pallet"], names);
        Assert.Equal(Enum.GetValues<AmountUnit>(), names.Select(StoredNames.ToAmountUnit));
    }

    [Fact]
    public void SalesChannelsKeepTheirStoredNames()
    {
        string[] names = [.. Enum.GetValues<SalesChannel>().Select(salesChannel => salesChannel.ToStoredName())];

        Assert.Equal(["OnlineSale", "Wholesale"], names);
        Assert.Equal(Enum.GetValues<SalesChannel>(), names.Select(StoredNames.ToSalesChannel));
    }
}
