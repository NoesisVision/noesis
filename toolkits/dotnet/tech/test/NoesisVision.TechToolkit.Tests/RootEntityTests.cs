using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Tests;

public sealed class RootEntityTests
{
    [Fact]
    public void ANewRootHasNoStateChanges() =>
        Assert.Empty(new Parcel(Guid.NewGuid()).NewStateChanges);

    [Fact]
    public void TheRootKeepsTheStateChangesOfItsBehaviorsInTheirOrder()
    {
        var parcel = new Parcel(Guid.NewGuid());

        var packed = parcel.Pack(Packing.Box);
        var repacked = parcel.Pack(Packing.Pallet);

        Assert.Equal([packed, repacked], parcel.NewStateChanges);
    }

    [Fact]
    public void ABehaviorRecordsAndReturnsAllItsStateChanges()
    {
        var parcel = new Parcel(Guid.NewGuid());

        var changes = parcel.PackTwice(Packing.Box, Packing.Pallet);

        Assert.Equal([new ParcelPacked(Packing.Box), new ParcelPacked(Packing.Pallet)], changes);
        Assert.Equal(changes, parcel.NewStateChanges);
    }

    [Fact]
    public void TheRootHasTheIdItWasCreatedWith()
    {
        var id = Guid.NewGuid();

        Assert.Equal(id, new Parcel(id).Id);
    }

    [Fact]
    public void RootsOfTheSameTypeWithTheSameIdAreEqual()
    {
        var id = Guid.NewGuid();
        var parcel = new Parcel(id);
        parcel.Pack(Packing.Box);

        Assert.Equal(new Parcel(id), parcel);
        Assert.Equal(new Parcel(id).GetHashCode(), parcel.GetHashCode());
    }

    [Fact]
    public void RootsWithOtherIdsAreNotEqual() =>
        Assert.NotEqual(new Parcel(Guid.NewGuid()), new Parcel(Guid.NewGuid()));

    [Fact]
    public void RootsOfOtherTypesWithTheSameIdAreNotEqual()
    {
        var id = Guid.NewGuid();

        Assert.False(new Parcel(id).Equals(new Crate(id)));
    }

    [Fact]
    public void ARootWithoutStateChangesIsEqualToARootOfItsTypeWithTheSameId()
    {
        var id = Guid.NewGuid();

        Assert.Equal(new Label(id), new Label(id));
        Assert.NotEqual(new Label(id), new Label(Guid.NewGuid()));
    }

    [Fact]
    public void ARootWithStateChangesIsARootEntityOfItsIdAlone()
    {
        RootEntity<Guid> root = new Parcel(Guid.NewGuid());

        Assert.False(root.Equals(new Label(root.Id)));
    }

    private sealed record ParcelPacked(Packing Packing) : StateChange;

    private sealed class Label(Guid id) : RootEntity<Guid>(id);

    private sealed class Parcel(Guid id) : RootEntity<Guid, ParcelPacked>(id)
    {
        public ParcelPacked Pack(Packing packing)
        {
            var packed = new ParcelPacked(packing);
            Record(packed);
            return packed;
        }

        public IReadOnlyList<ParcelPacked> PackTwice(Packing first, Packing second) =>
            Record(new ParcelPacked(first), new ParcelPacked(second));
    }

    private sealed class Crate(Guid id) : RootEntity<Guid, ParcelPacked>(id);
}
