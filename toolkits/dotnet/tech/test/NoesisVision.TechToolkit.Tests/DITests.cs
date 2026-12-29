using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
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
        var useCases = new ServiceCollection().AddBehaviorsOf(typeof(Ordering))
            .Where(service => service.ServiceType.IsGenericType);

        Assert.Equal(
        [
            (typeof(UseCase<PlaceOrder, OrderPlaced>), ServiceLifetime.Scoped),
            (typeof(UseCase<CancelOrder, OrderCancelled>), ServiceLifetime.Scoped),
            (typeof(UseCase<ReturnOrder, OrderPlaced>), ServiceLifetime.Scoped),
        ], useCases.Select(service => (service.ServiceType, service.Lifetime)));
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

    [Fact]
    public async Task VerificationNamesEveryUseCaseThatMissesADependencyAndNoOther()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddScoped(_ => new Stock("paper"))
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Transparent<,>));
        await using var app = builder.Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Equal(
            $"Use cases are not wired correctly:{Environment.NewLine}" +
            $" - {typeof(UseCase<CancelOrder, OrderCancelled>)}: No service for type '{typeof(Archive)}' has been registered.",
            refused.Message);
    }

    [Fact]
    public async Task ABehaviorTakesTheKeyedDependencyThatItsParameterNames()
    {
        using var container = new ServiceCollection()
            .AddSingleton("any")
            .AddKeyedSingleton("eu", "european")
            .AddBehaviorsOf(typeof(KeyedDependency))
            .BuildServiceProvider();

        Assert.Equal("european", await container.GetRequiredService<UseCase<int, string>>()(1));
    }

    [Fact]
    public async Task VerificationNamesAUseCaseWhoseDependencyThrows()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddScoped<string>(_ => throw new ArgumentException("bad rate"))
            .AddBehaviorsOf(typeof(KeyedDependency))
            .AddKeyedScoped<string>("eu", (_, _) => throw new ArgumentException("bad rate"));
        await using var app = builder.Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Contains($"{typeof(UseCase<int, string>)}: ArgumentException: bad rate", refused.Message);
    }

    [Fact]
    public void AServiceWithoutAPublicBehaviorIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection().AddBehaviorsOf(typeof(Stock)));

        Assert.Equal($"{typeof(Stock)} has no public static method that returns a use case.", refused.Message);
    }

    [Fact]
    public async Task VerificationNamesAUseCaseThatAReplacementLeavesWithoutItsDecorators()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddKeyedSingleton("eu", "european")
            .AddBehaviorsOf(typeof(KeyedDependency))
            .DecorateUseCasesOutermostFirst(typeof(Transparent<,>))
            .AddScoped<UseCase<int, string>>(_ => _ => Task.FromResult("replaced"));
        await using var app = builder.Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Contains($"{typeof(UseCase<int, string>)}: it is registered by hand", refused.Message);
    }

    private static class KeyedDependency
    {
        public static UseCase<int, string> Name([FromKeyedServices("eu")] string name) => _ => Task.FromResult(name);
    }

    [Fact]
    public async Task VerificationNamesAUseCaseWhoseDecoratorMissesADependency()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Metered<,>));
        await using var app = builder.Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Contains(typeof(UseCase<PlaceOrder, OrderPlaced>).ToString(), refused.Message);
        Assert.Contains(typeof(Meter).ToString(), refused.Message);
    }

    [Fact]
    public async Task VerificationCreatesScopedDependenciesInAScopeOfItsOwnAndDisposesOfThem()
    {
        List<string> created = [];
        var builder = WebApplication.CreateBuilder();
        builder.Host.UseDefaultServiceProvider(options => options.ValidateScopes = options.ValidateOnBuild = true);
        builder.Services
            .AddSingleton(created)
            .AddScoped<Meter>()
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(Metered<,>));
        await using var app = builder.Build();

        await app.VerifyUseCases();

        Assert.Equal(["Meter created", "Meter disposed"], created);
    }

    [Fact]
    public async Task VerificationNamesEveryEndpointWhoseUseCaseNobodyRegistered()
    {
        await using var app = WebApplication.CreateBuilder().Build();
        var orders = app.MapGroup("/shop").MapGroup("/orders");
        orders.MapPost<CancelOrder, OrderCancelled>("/cancellations");
        orders.MapPost("/placements", (PlaceOrder command, UseCase<PlaceOrder, OrderPlaced> place) => place(command));

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Equal(
            $"Use cases are not wired correctly:{Environment.NewLine}" +
            $" - POST /shop/orders/cancellations asks for {typeof(UseCase<CancelOrder, OrderCancelled>)}. " +
            $"Call AddBehaviorsOf with the service whose behavior takes {typeof(CancelOrder)}.{Environment.NewLine}" +
            $" - POST /shop/orders/placements asks for {typeof(UseCase<PlaceOrder, OrderPlaced>)}. " +
            $"Call AddBehaviorsOf with the service whose behavior takes {typeof(PlaceOrder)}.",
            refused.Message);
    }

    [Fact]
    public async Task VerificationNamesAnEndpointThatExpectsAnotherOutputOfAUseCase()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering));
        await using var app = builder.Build();
        app.MapPost<PlaceOrder, OrderCancelled>("/placements");

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.EndsWith(
            $" - POST /placements asks for {typeof(UseCase<PlaceOrder, OrderCancelled>)}. " +
            $"The registered behavior that takes {typeof(PlaceOrder)} is a {typeof(UseCase<PlaceOrder, OrderPlaced>)}.",
            refused.Message);
    }

    [Fact]
    public async Task VerificationNamesAnEndpointWhoseParametersObjectAsksForAMissingUseCase()
    {
        await using var app = WebApplication.CreateBuilder().Build();
        app.MapGet("/lengths/{text}", ([AsParameters] Measuring measuring) => measuring.Measure(measuring.Text));

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(app.VerifyUseCases);

        Assert.Contains("GET /lengths/{text} asks for", refused.Message, StringComparison.Ordinal);
    }

    private sealed record Measuring(string Text, UseCase<string, int> Measure);

    [Fact]
    public async Task VerificationAcceptsEndpointsWhoseUseCasesAreRegisteredAndEndpointsWithoutOne()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddScoped<UseCase<string, int>>(_ => text => Task.FromResult(text.Length))
            .AddBehaviorsOf(typeof(Ordering));
        await using var app = builder.Build();
        app.MapPost<PlaceOrder, OrderPlaced>("/placements");
        app.MapGet("/lengths/{text}", (string text, UseCase<string, int> measure) => measure(text));
        app.MapGet("/health", () => "fine");
        app.MapFallback(context => context.Response.WriteAsync("nothing here"));

        await app.VerifyUseCases();
    }

    private sealed class Meter : IDisposable
    {
        private readonly List<string> _events;

        public Meter(List<string> events)
        {
            _events = events;
            _events.Add("Meter created");
        }

        public void Dispose() => _events.Add("Meter disposed");
    }

    private sealed class Transparent<TInput, TOutput>(UseCase<TInput, TOutput> inner) : UseCaseDecorator<TInput, TOutput>
    {
        public Task<TOutput> Run(TInput input) => inner(input);
    }

    private sealed class Metered<TInput, TOutput>(UseCase<TInput, TOutput> inner, Meter meter) : UseCaseDecorator<TInput, TOutput>
    {
        public Task<TOutput> Run(TInput input)
        {
            ArgumentNullException.ThrowIfNull(meter);
            return inner(input);
        }
    }

    private static T Created<T>(List<string> created, T dependency)
    {
        created.Add(typeof(T).Name);
        return dependency;
    }
}
