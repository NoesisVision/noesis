using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>
/// The names that the database keeps for the members of an enum. A renamed member keeps its stored name, so that the
/// rows written before stay readable.
/// </summary>
[Layer("Adapters")]
internal static class StoredNames
{
    public static string ToStoredName(this Currency currency) => currency switch
    {
        Currency.PLN => "PLN",
        Currency.USD => "USD",
        Currency.EUR => "EUR",
        _ => throw new ArgumentOutOfRangeException(nameof(currency), currency, null)
    };

    public static Currency ToCurrency(string storedName) => storedName switch
    {
        "PLN" => Currency.PLN,
        "USD" => Currency.USD,
        "EUR" => Currency.EUR,
        _ => throw new DesignError($"No currency is stored as {storedName}.")
    };

    public static string ToStoredName(this AmountUnit unit) => unit switch
    {
        AmountUnit.Unit => "Unit",
        AmountUnit.Box => "Box",
        AmountUnit.Pallet => "Pallet",
        _ => throw new ArgumentOutOfRangeException(nameof(unit), unit, null)
    };

    public static AmountUnit ToAmountUnit(string storedName) => storedName switch
    {
        "Unit" => AmountUnit.Unit,
        "Box" => AmountUnit.Box,
        "Pallet" => AmountUnit.Pallet,
        _ => throw new DesignError($"No unit of an amount is stored as {storedName}.")
    };

    public static string ToStoredName(this SalesChannel salesChannel) => salesChannel switch
    {
        SalesChannel.OnlineSale => "OnlineSale",
        SalesChannel.Wholesale => "Wholesale",
        _ => throw new ArgumentOutOfRangeException(nameof(salesChannel), salesChannel, null)
    };

    public static SalesChannel ToSalesChannel(string storedName) => storedName switch
    {
        "OnlineSale" => SalesChannel.OnlineSale,
        "Wholesale" => SalesChannel.Wholesale,
        _ => throw new DesignError($"No sales channel is stored as {storedName}.")
    };
}
