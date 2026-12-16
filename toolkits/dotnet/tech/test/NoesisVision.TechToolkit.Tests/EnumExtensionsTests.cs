namespace NoesisVision.TechToolkit.Tests;

public sealed class EnumExtensionsTests
{
    [Theory]
    [InlineData("Pallet")]
    [InlineData("pallet")]
    [InlineData("PALLET")]
    public void ANameInAnyCaseIsTheMemberItNames(string name) =>
        Assert.Equal(Packing.Pallet, name.ToDomainModel<Packing>());

    [Fact]
    public void ANameThatIsNoMemberIsRefused() =>
        Assert.Throws<ArgumentException>(() => "crate".ToDomainModel<Packing>());
}
