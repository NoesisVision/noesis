using Microsoft.Extensions.DependencyInjection;

using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class UseCaseDecoratorTests
{
    [Fact]
    public async Task TheFirstDecoratorIsTheOutermostAndTheLastCallsTheUseCase()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped(_ => new Stock("paper"))
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>), typeof(Inner<,>))
            .BuildServiceProvider();

        var placed = await container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>()(new PlaceOrder("paper"));

        Assert.Equal(new OrderPlaced("paper"), placed);
        Assert.Equal(["Outer PlaceOrder", "Inner PlaceOrder"], calls);
    }

    [Fact]
    public async Task EveryUseCaseIsDecoratedAndKeepsItsLifetime()
    {
        var calls = new Calls();
        var services = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>));
        using var container = services.BuildServiceProvider();

        await container.GetRequiredService<UseCase<CancelOrder, OrderCancelled>>()(new CancelOrder("ink"));

        Assert.Equal(["Outer CancelOrder"], calls);
        Assert.Equal(
            [ServiceLifetime.Scoped, ServiceLifetime.Scoped, ServiceLifetime.Scoped],
            services.Where(service => service.ServiceType.Name.StartsWith("UseCase")).Select(service => service.Lifetime));
    }

    [Fact]
    public async Task AUseCaseAddedAfterTheDecoratorsIsDecoratedToo()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped(_ => new Stock("paper"))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>), typeof(Inner<,>))
            .AddBehaviorsOf(typeof(Ordering))
            .BuildServiceProvider();

        await container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>()(new PlaceOrder("paper"));

        Assert.Equal(["Outer PlaceOrder", "Inner PlaceOrder"], calls);
    }

    [Fact]
    public async Task ADecoratorThatEachModuleAddsRunsOnce()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped(_ => new Stock("paper"))
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>), typeof(Inner<,>))
            .AddBehaviorsOf(typeof(Counting))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>), typeof(Inner<,>))
            .BuildServiceProvider();

        await container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>()(new PlaceOrder("paper"));
        await container.GetRequiredService<UseCase<string, int>>()("ink");

        Assert.Equal(["Outer PlaceOrder", "Inner PlaceOrder", "Outer String", "Inner String"], calls);
    }

    [Fact]
    public async Task ADecoratorOfALaterCallRunsInsideThoseOfAnEarlierOne()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddBehaviorsOf(typeof(Counting))
            .DecorateUseCasesOutermostFirst(typeof(Outer<,>))
            .DecorateUseCasesOutermostFirst(typeof(Inner<,>))
            .BuildServiceProvider();

        await container.GetRequiredService<UseCase<string, int>>()("ink");

        Assert.Equal(["Outer String", "Inner String"], calls);
    }

    [Fact]
    public void ADecoratorThatIsNoOpenGenericUseCaseDecoratorIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddBehaviorsOf(typeof(Ordering)).DecorateUseCasesOutermostFirst(typeof(Stock)));

        Assert.Equal(
            $"{typeof(Stock)} cannot decorate use cases: it must be an open generic class implementing " +
            "UseCaseDecorator`2 with its own type parameters, in their order.",
            refused.Message);
    }

    [Fact]
    public async Task ADecoratorLeavesTheUseCasesItsTypeConstraintsExcludeAsTheyAre()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped(_ => new Stock("paper"))
            .AddBehaviorsOf(typeof(Ordering))
            .AddBehaviorsOf(typeof(Counting))
            .DecorateUseCasesOutermostFirst(typeof(OnlyTexts<,>))
            .BuildServiceProvider();

        await container.GetRequiredService<UseCase<string, int>>()("ink");
        await container.GetRequiredService<UseCase<PlaceOrder, OrderPlaced>>()(new PlaceOrder("paper"));

        Assert.Equal(["Text String"], calls);
    }

    [Fact]
    public void ADecoratorWhoseTypeParametersAreNotThoseOfTheUseCaseIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().DecorateUseCasesOutermostFirst(typeof(Swapped<,>)));

        Assert.StartsWith($"{typeof(Swapped<,>)} cannot decorate use cases", refused.Message);
    }

    private sealed class OnlyTexts<TInput, TOutput>(UseCase<TInput, TOutput> inner, Calls calls) : UseCaseDecorator<TInput, TOutput>
        where TInput : IEnumerable<char>
    {
        public Task<TOutput> Run(TInput input)
        {
            calls.Add($"Text {typeof(TInput).Name}");
            return inner(input);
        }
    }

    private sealed class Swapped<TOutput, TInput>(UseCase<TInput, TOutput> inner) : UseCaseDecorator<TInput, TOutput>
    {
        public Task<TOutput> Run(TInput input) => inner(input);
    }

    private static class Counting
    {
        public static UseCase<string, int> Count() => text => Task.FromResult(text.Length);
    }

    private sealed class Calls : List<string>;

    private sealed class Outer<TInput, TOutput>(UseCase<TInput, TOutput> inner, Calls calls) : UseCaseDecorator<TInput, TOutput>
    {
        public Task<TOutput> Run(TInput input)
        {
            calls.Add($"Outer {typeof(TInput).Name}");
            return inner(input);
        }
    }

    private sealed class Inner<TInput, TOutput>(UseCase<TInput, TOutput> inner, Calls calls) : UseCaseDecorator<TInput, TOutput>
    {
        public Task<TOutput> Run(TInput input)
        {
            calls.Add($"Inner {typeof(TInput).Name}");
            return inner(input);
        }
    }
}
