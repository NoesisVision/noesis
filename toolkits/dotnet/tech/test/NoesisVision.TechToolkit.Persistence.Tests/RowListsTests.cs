using NoesisVision.TechToolkit.Persistence.Tests.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class RowListsTests
{
    private readonly BasketItemRow[] _rows = [new("pen", 1, null), new("ink", 2, null)];

    [Fact]
    public void Only_the_matching_row_is_replaced_and_the_list_itself_stays()
    {
        var changed = _rows.ReplaceSingle(row => row.Sku == "ink", row => row with { Quantity = 5 });

        Assert.Same(_rows[0], changed[0]);
        Assert.Equal(new BasketItemRow("ink", 5, null), changed[1]);
        Assert.Equal(2, _rows[1].Quantity);
    }

    [Fact]
    public void A_row_that_is_not_there_cannot_be_changed() =>
        Assert.Throws<InvalidOperationException>(() => _rows.ReplaceSingle(row => row.Sku == "glue", row => row));
}
