namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <param name="Shelf">A column the domain does not know.</param>
public sealed record BasketItemRow(string Sku, int Quantity, string? Shelf);
