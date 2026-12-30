namespace NoesisVision.TechToolkit.Tests;

public sealed class StoredNamesTests
{
    [Fact]
    public void AMemberIsStoredUnderItsStoredNameAndReadFromIt()
    {
        Assert.Equal("NEW", Status.Created.ToStoredName());
        Assert.Equal(Status.Created, "NEW".FromStoredName<Status>());
        Assert.Equal(Status.Closed, "CLOSED".FromStoredName<Status>());
    }

    [Theory]
    [InlineData("Created")]
    [InlineData("new")]
    [InlineData("0")]
    public void OnlyTheExactStoredNameIsRead(string name)
    {
        var refused = Assert.Throws<CorruptedDataError>(() => name.FromStoredName<Status>());

        Assert.Equal($"No member of Status is stored as {name}.", refused.Message);
    }

    [Fact]
    public void ANumberThatIsNoMemberIsNotStored()
    {
        var refused = Assert.Throws<DesignError>(() => ((Status)7).ToStoredName());

        Assert.Equal("Status has no member 7.", refused.Message);
    }

    [Fact]
    public void AMemberWithoutAStoredNameIsRefusedAlsoWhenAnotherMemberIsUsed()
    {
        var refused = Assert.Throws<DesignError>(() => Unnamed.First.ToStoredName());

        Assert.Equal("Unnamed.Second has no stored name. Give it one with [StoredAs].", refused.Message);
    }

    [Fact]
    public void TwoMembersWithOneStoredNameAreRefused()
    {
        var refused = Assert.Throws<DesignError>(() => "A".FromStoredName<Ambiguous>());

        Assert.Equal("Two members of Ambiguous are stored as A.", refused.Message);
    }

    [Fact]
    public void TwoMembersWithOneValueAreRefused()
    {
        var refused = Assert.Throws<DesignError>(() => Alias.First.ToStoredName());

        Assert.Equal("Alias.Second has the value of another member, so it cannot have a stored name of its own.", refused.Message);
    }

    private enum Status
    {
        [StoredAs("NEW")] Created,
        [StoredAs("CLOSED")] Closed
    }

    private enum Unnamed
    {
        [StoredAs("FIRST")] First,
        Second
    }

    private enum Alias
    {
        [StoredAs("FIRST")] First,
        [StoredAs("SECOND")] Second = First
    }

    private enum Ambiguous
    {
        [StoredAs("A")] First,
        [StoredAs("A")] Second
    }
}
