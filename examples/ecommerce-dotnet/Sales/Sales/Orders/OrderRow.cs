using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
internal sealed record OrderRow(Guid Id, decimal MaxTotalCost, string Currency, Instant? PlacedOn, int Version);
