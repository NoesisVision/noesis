using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class QueryHandlerTests
{
    [Fact]
    public async Task AQueryHandlerIsRegisteredScopedAndAnOpenGenericOneIsNot()
    {
        var services = new ServiceCollection().AddQueryHandlers(typeof(QueryHandlerTests).Assembly);
        using var container = services.BuildServiceProvider();

        var service = Assert.Single(services, service => service is { IsKeyedService: false } && service.ServiceType == typeof(QueryHandler<Count, int>));
        Assert.Equal(ServiceLifetime.Scoped, service.Lifetime);
        Assert.DoesNotContain(services, service => service.ServiceType == typeof(QueryHandler<,>));
        Assert.Equal(7, await container.GetRequiredService<QueryHandler<Count, int>>().Handle(new Count()));
    }

    [Fact]
    public void ASecondHandlerOfTheSameQueryIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection()
            .AddScoped<QueryHandler<Count, int>>(_ => new CountHandler())
            .AddQueryHandlers(typeof(QueryHandlerTests).Assembly));

        Assert.StartsWith($"Convention conflict: {typeof(QueryHandler<Count, int>)} is implemented by {typeof(CountHandler)}", refused.Message);
    }

    [Fact]
    public async Task TheFirstDecoratorIsTheOutermost()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddQueryHandlers(typeof(QueryHandlerTests).Assembly)
            .DecorateQueryHandlersOutermostFirst(typeof(Logged<,>), typeof(Cached<,>))
            .BuildServiceProvider();

        var count = await container.GetRequiredService<QueryHandler<Count, int>>().Handle(new Count());

        Assert.Equal(7, count);
        Assert.Equal(["Logged Count", "Cached Count"], calls);
    }

    [Fact]
    public void ADecoratorThatIsNoOpenGenericQueryHandlerIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().DecorateQueryHandlersOutermostFirst(typeof(CountHandler)));

        Assert.Equal(
            $"{typeof(CountHandler)} cannot decorate query handlers: it must be an open generic class implementing " +
            "QueryHandler`2 with its own type parameters, in their order.",
            refused.Message);
    }

    private sealed class Calls : List<string>;

    private sealed record Count : Query;

    private sealed class CountHandler : QueryHandler<Count, int>
    {
        public Task<int> Handle(Count query) => Task.FromResult(7);
    }

    private sealed class Logged<TQuery, TResult>(QueryHandler<TQuery, TResult> inner, Calls calls) : QueryHandler<TQuery, TResult>
        where TQuery : Query
    {
        public Task<TResult> Handle(TQuery query)
        {
            calls.Add($"Logged {typeof(TQuery).Name}");
            return inner.Handle(query);
        }
    }

    private sealed class Cached<TQuery, TResult>(QueryHandler<TQuery, TResult> inner, Calls calls) : QueryHandler<TQuery, TResult>
        where TQuery : Query
    {
        public Task<TResult> Handle(TQuery query)
        {
            calls.Add($"Cached {typeof(TQuery).Name}");
            return inner.Handle(query);
        }
    }
}
