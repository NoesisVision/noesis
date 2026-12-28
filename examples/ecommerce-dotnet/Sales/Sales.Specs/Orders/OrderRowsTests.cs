using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using NodaTime;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>The order and its rows apply the same state changes, each in its own way, and must not drift apart.</summary>
public sealed class OrderRowsTests
{
    [Fact]
    public void AnOrderAndItsRowsReachTheSameStateAfterEveryChange()
    {
        HashSet<string> applied = [];
        for (var seed = 0; seed < 200; seed++)
        {
            var id = OrderId.New();
            var stateChanges = RandomChangesOf(id, new Random(seed));
            OrderRows? rows = null;
            for (var count = 1; count <= stateChanges.Count; count++)
            {
                rows = OrderRows.Apply(rows, stateChanges[count - 1]);
                applied.Add(stateChanges[count - 1].Value!.GetType().Name);
                Assert.Equal(PrivateState.Of(Order.RestoreFrom(id, stateChanges.Take(count))), PrivateState.Of(rows.ToOrder()));
            }
        }

        Assert.Equal(StateChanges.GetCaseNames<Order.StateChanged>(), applied.Order());
    }

    private static List<Order.StateChanged> RandomChangesOf(OrderId id, Random random)
    {
        List<Order.StateChanged> stateChanges = [new Order.Created(id, Pln(random.Next(1, 10_000)))];
        List<ProductUnit> added = [];
        for (var step = 0; step < 20; step++)
        {
            if (added.Count == 0 || random.Next(3) == 0)
            {
                var productAmount = ProductAmount.Of(ProductId.New(), random.Next(1, 50), (AmountUnit)random.Next(3));
                added.Add(productAmount.ProductUnit);
                stateChanges.Add(new Order.ProductAdded(productAmount));
                continue;
            }

            var unit = added[random.Next(added.Count)];
            stateChanges.Add(random.Next(2) == 0
                ? new Order.ProductAmountIncreased(ProductAmount.Of(unit.ProductId, random.Next(1, 50), unit.Unit))
                : new Order.PriceAgreementSet(unit, RandomAgreement(random)));
        }

        stateChanges.Add(new Order.Placed(Today));
        return stateChanges;
    }

    private static Order.PriceAgreement RandomAgreement(Random random) => random.Next(3) switch
    {
        0 => new Order.NoAgreement(),
        1 => new Order.TemporaryAgreement(Eur(random.Next(1, 1_000) / 100m), Today + Duration.FromHours(random.Next(48))),
        _ => new Order.FinalAgreement(Pln(random.Next(1, 1_000))),
    };
}
