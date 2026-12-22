using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>A root with state changes. Only <see cref="Describe"/>, made for assertions, shows its state.</summary>
public sealed class Basket : RootEntity<BasketId, BasketChanged>
{
    private string _owner = "";
    private readonly SortedDictionary<string, int> _items = new(StringComparer.Ordinal);

    private Basket(BasketId id) : base(id) { }

    public static Basket New(string owner)
    {
        var basket = new Basket(new BasketId(Guid.NewGuid()));
        basket.Record(new BasketChanged.Created(basket.Id, owner));

        return basket;
    }

    public static Basket RestoreFrom(BasketId id, string owner, IEnumerable<(string Sku, int Quantity)> items)
    {
        var basket = new Basket(id) { _owner = owner };
        foreach (var (sku, quantity) in items)
            basket._items.Add(sku, quantity);

        return basket;
    }

    public static Basket RestoreFrom(BasketId id, IEnumerable<BasketChanged> stateChanges)
    {
        var basket = new Basket(id);
        basket.Replay(stateChanges);

        return basket;
    }

    public void Add(string sku, int quantity) => Record(_items.ContainsKey(sku)
        ? new BasketChanged.QuantityIncreased(sku, quantity)
        : new BasketChanged.ItemAdded(sku, quantity));

    public void Remove(string sku)
    {
        if (_items.ContainsKey(sku))
            Record(new BasketChanged.ItemRemoved(sku));
    }

    public string Describe() => $"{_owner}: {string.Join(", ", _items.Select(item => $"{item.Value} {item.Key}"))}";

    protected override void Apply(BasketChanged stateChange)
    {
        switch (stateChange)
        {
            case BasketChanged.Created created: _owner = created.Owner; break;
            case BasketChanged.ItemAdded added: _items.Add(added.Sku, added.Quantity); break;
            case BasketChanged.QuantityIncreased increased: _items[increased.Sku] += increased.By; break;
            case BasketChanged.ItemRemoved removed: _items.Remove(removed.Sku); break;
            default: throw new DesignError($"{stateChange} is not applied to a basket.");
        }
    }
}
