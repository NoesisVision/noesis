using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Tests;

public sealed class EntityTests
{
    [Fact]
    public void AnEntityHasTheIdItWasCreatedWith()
    {
        var id = Guid.NewGuid();

        Assert.Equal(id, new Label(id, "Fragile").Id);
    }

    [Fact]
    public void EntitiesOfTheSameTypeWithTheSameIdAreEqualWhateverTheirState()
    {
        var id = Guid.NewGuid();

        Assert.Equal(new Label(id, "Fragile"), new Label(id, "Heavy"));
        Assert.Equal(new Label(id, "Fragile").GetHashCode(), new Label(id, "Heavy").GetHashCode());
    }

    [Fact]
    public void EntitiesWithOtherIdsAreNotEqual() =>
        Assert.NotEqual(new Label(Guid.NewGuid(), "Fragile"), new Label(Guid.NewGuid(), "Fragile"));

    [Fact]
    public void EntitiesOfOtherTypesWithTheSameIdAreNotEqual()
    {
        var id = Guid.NewGuid();

        Assert.False(new Label(id, "Fragile").Equals(new Stamp(id)));
    }

    private sealed class Label(Guid id, string text) : Entity<Guid>(id)
    {
        public string Text { get; } = text;
    }

    private sealed class Stamp(Guid id) : Entity<Guid>(id);
}
