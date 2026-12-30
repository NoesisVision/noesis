namespace NoesisVision.TechToolkit.Tests;

public sealed class ReadDataTests
{
    [Fact]
    public void Data_that_keeps_the_rules_is_converted() => Assert.Equal(3, ReadData.Of("Order", 7, () => 3));

    public static TheoryData<Exception> BrokenRules() =>
    [
        new InvalidValueError("The amount is -1.", code: "amount-not-positive"),
        new OperationRefusedError("The amount is -1.", code: "order-closed"),
        new ImpossibleStateError("The amount is -1."),
        new CorruptedDataError("The amount is -1.")
    ];

    [Theory]
    [MemberData(nameof(BrokenRules), DisableDiscoveryEnumeration = true)]
    public void Data_that_breaks_a_rule_is_corrupted_and_its_resource_is_named(Exception cause)
    {
        var corrupted = Assert.Throws<CorruptedDataError>(() => ReadData.Of<int>("Order", 7, () => throw cause));

        Assert.Equal("The data of Order '7' is corrupted: The amount is -1.", corrupted.Message);
        Assert.Equal(("Order", 7), (corrupted.Resource, corrupted.Id));
        Assert.Same(cause, corrupted.InnerException);
    }

    [Fact]
    public void The_resource_that_is_named_first_stays()
    {
        var item = new CorruptedDataError("Item", 1, new ImpossibleStateError("The amount is -1."));

        Assert.Same(item, Assert.Throws<CorruptedDataError>(() => ReadData.Of<int>("Order", 7, () => throw item)));
    }

    [Fact]
    public void A_mistake_in_the_code_is_no_corrupted_data() =>
        Assert.Throws<DesignError>(() => ReadData.Of<int>("Order", 7, () => throw new DesignError("The order is unknown.")));
}
