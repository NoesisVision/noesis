using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public abstract record BasketChanged : StateChange
{
    public sealed record Created(BasketId Id, string Owner) : BasketChanged;

    public sealed record ItemAdded(string Sku, int Quantity) : BasketChanged;

    public sealed record QuantityIncreased(string Sku, int By) : BasketChanged;

    public sealed record ItemRemoved(string Sku) : BasketChanged;
}
