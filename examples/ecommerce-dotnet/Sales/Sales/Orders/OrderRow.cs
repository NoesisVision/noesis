using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
public sealed record OrderRow(Guid Id, decimal MaxTotalCost, string Currency, DateTime? PlacedOn, int Version);
