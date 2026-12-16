using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit.Tests;

public sealed class ContainerDriverTests
{
    private static readonly Behavior<Nothing, int> Count = Bdd.Behavior((Drawer drawer) => drawer.Count());

    private StepContext Context { get; } = new() { Text = "a step", CancellationToken = TestContext.Current.CancellationToken };

    [Fact]
    public async Task TheSubjectOfABehaviorIsTheServiceOfTheTypeItRunsOn()
    {
        await using var services = new ServiceCollection()
            .AddBehaviorsOf(typeof(Bank))
            .AddSingleton<Account>()
            .BuildServiceProvider();
        var driver = new ContainerDriver(services);

        var opened = await driver.Execute(BankBehaviors.Open, "Ann", Context);
        await driver.Execute(AccountBehaviors.Deposit, 5, Context);

        Assert.Equal(3, opened);
        Assert.Equal(5, services.GetRequiredService<Account>().GetBalance());
    }

    [Fact]
    public async Task EachStepRunsInAScopeOfItsOwnThatEndsWithIt()
    {
        List<Drawer> drawers = [];
        await using var services = new ServiceCollection()
            .AddScoped<Account>()
            .AddScoped(provider =>
            {
                var drawer = new Drawer(provider.GetRequiredService<Account>());
                drawers.Add(drawer);
                return drawer;
            })
            .BuildServiceProvider();
        var driver = new ContainerDriver(services);

        await driver.Execute(AccountBehaviors.Deposit, 5, Context);
        var counted = await driver.Execute(Count, new Nothing(), Context);

        Assert.Equal(0, counted);
        Assert.True(Assert.Single(drawers).Disposed);
    }

    [Fact]
    public async Task ABehaviorWhoseSubjectTheContainerLacksCannotRunAtTheApplicationServiceLevel()
    {
        await using var services = new ServiceCollection().BuildServiceProvider();

        var error = await Assert.ThrowsAsync<BehaviorNotAtLevel>(() => new ContainerDriver(services).Execute(BankBehaviors.Open, "Ann", Context));

        Assert.Equal("\"Open\" cannot run at the application service level: the container has no UseCase<string, int>.", error.Message);
        Assert.Equal(DriverLevel.ApplicationService, error.Level);
        Assert.Equal("Open", error.Behavior);
    }

    [Fact]
    public async Task ABehaviorWhoseSubjectTheContainerCannotCreateCannotRunAtTheApplicationServiceLevel()
    {
        await using var services = new ServiceCollection().AddScoped<Drawer>().BuildServiceProvider();

        var error = await Assert.ThrowsAsync<BehaviorNotAtLevel>(() => new ContainerDriver(services).Execute(Count, new Nothing(), Context));

        Assert.StartsWith("\"Count\" cannot run at the application service level: the container cannot create Drawer: ", error.Message);
    }

    [Fact]
    public async Task ABehaviorWhoseSubjectTheTestDidNotGiveCannotRunAtTheBuildingBlockLevel()
    {
        var error = await Assert.ThrowsAsync<BehaviorNotAtLevel>(() => DirectDriver.Of(new Till()).Execute(Count, new Nothing(), Context));

        Assert.Equal("\"Count\" cannot run at the building block level: the test gave no Drawer.", error.Message);
    }
}
