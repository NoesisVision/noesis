using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

[Table("basket_items")]
public sealed partial record StoredBasketItemRow(Guid BasketId, string Sku, int Quantity, string? Shelf);
