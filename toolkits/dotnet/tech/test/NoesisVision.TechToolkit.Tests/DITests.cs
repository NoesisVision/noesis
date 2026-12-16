using Microsoft.Extensions.DependencyInjection;

using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class DITests
{
    [Fact]
    public void TwoBehaviorsThatTakeOneInputTypeAreRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddBehaviorsOf(typeof(TwoPlacings)));

        Assert.Equal(
            $"TwoPlacings.PlaceAndCancel: another behavior already takes {typeof(PlaceOrder).FullName}; " +
            "one input type belongs to one behavior.",
            refused.Message);
    }

    [Fact]
    public void AGenericBehaviorIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddBehaviorsOf(typeof(Generic)));

        Assert.Equal("Generic.Echo: a behavior is no generic method; the container cannot name its use case.", refused.Message);
    }

    [Fact]
    public void EachMethodThatReturnsAUseCaseIsRegisteredScopedAndNoOther()
    {
        var services = new ServiceCollection().AddBehaviorsOf(typeof(Ordering));

        Assert.Equal(
        [
            (typeof(UseCase<PlaceOrder, OrderPlaced>), ServiceLifetime.Scoped),
            (typeof(UseCase<CancelOrder, OrderCancelled>), ServiceLifetime.Scoped),
            (typeof(UseCase<ReturnOrder, OrderPlaced>), ServiceLifetime.Scoped),
        ], services.Select(service => (service.ServiceType, service.Lifetime)));
    }

    [Fact]
    public void AUseCaseFromTheContainerCreatesOnlyItsOwnDependencies()
    {
        List<string> created = [];
        using var container = new ServiceCollection()
            .AddScoped(_ => Created(created, new Stock("paper")))
            .AddScoped(_ => Created(created, new Archive()))
            .AddBehaviorsOf(typeof(Ordering))
            .BuildServiceProvider();

        container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>();

        Assert.Equal([nameof(Stock)], created);
    }

    [Fact]
    public async Task EveryMethodThatReturnsAUseCaseIsABehavior()
    {
        using var container = new ServiceCollection()
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering))
            .BuildServiceProvider();

        var placed = await container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>()(new PlaceOrder("paper"));
        var cancelled = await container.GetRequiredService<UseCase<CancelOrder, OrderCancelled>>()(new CancelOrder("ink"));

        Assert.Equal(new OrderPlaced("paper"), placed);
        Assert.Equal(new OrderCancelled("ink"), cancelled);
    }

    private static T Created<T>(List<string> created, T dependency)
    {
        created.Add(typeof(T).Name);
        return dependency;
    }
}
