using MyCompany.ECommerce.Sales.Commons;
using NodaTime;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
[Table("orders")]
internal sealed partial record OrderRow(Guid Id, decimal MaxTotalCost, string Currency, Instant? PlacedOn, int Version)
{
    public Money GetMaxTotalCost() => new(MaxTotalCost, Currency.FromStoredName<Currency>());
}
