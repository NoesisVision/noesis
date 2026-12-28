using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>The header and its rows apply the same state changes, each in its own way, and must not drift apart.</summary>
public class OrderHeaderRowsTests
{
    [Fact]
    public void AHeaderAndItsRowsReachTheSameStateAfterEveryChange()
    {
        HashSet<string> applied = [];
        for (var seed = 0; seed < 200; seed++)
        {
            var header = RandomlyChanged(new Random(seed));
            OrderHeaderRows? rows = null;
            for (var count = 1; count <= header.NewStateChanges.Count; count++)
            {
                rows = OrderHeaderRows.Apply(rows, header.NewStateChanges[count - 1]);
                applied.Add(header.NewStateChanges[count - 1].Value!.GetType().Name);
                var replayed = OrderHeader.RestoreFrom(header.Id, header.NewStateChanges.Take(count));
                Assert.Equal(PrivateState.Of(replayed), PrivateState.Of(rows.ToHeader()));
            }

            Assert.Equal(PrivateState.Of(header), PrivateState.Of(rows!.ToHeader()));
        }

        Assert.Equal(StateChanges.CasesOf<OrderHeader.StateChanged>(), applied.Order());
    }

    private static OrderHeader RandomlyChanged(Random random)
    {
        var header = OrderHeader.New(OrderId.New(), AClient, SalesChannel.Wholesale, random.Next(2) == 0 ? null : Invoicing);
        for (var step = 0; step < 20; step++)
        {
            switch (random.Next(4))
            {
                case 0: header.AddNote(Guid.NewGuid(), $"Note {step}", Today); break;
                case 1: header.InvoicingDetails = AnyInvoicing(step); break;
                case 2 when header.Notes.Count > 0: header.EditNote(AnyNoteOf(header), $"Edited {step}", Tomorrow); break;
                case 3 when header.Notes.Count > 0: header.RemoveNote(AnyNoteOf(header)); break;
            }
        }

        return header;

        InvoicingDetails? AnyInvoicing(int step) =>
            random.Next(3) == 0 ? null : Invoicing with { TaxId = new TaxId($"PL{step}") };

        OrderNoteId AnyNoteOf(OrderHeader changed) => changed.Notes[random.Next(changed.Notes.Count)].Id;
    }
}
