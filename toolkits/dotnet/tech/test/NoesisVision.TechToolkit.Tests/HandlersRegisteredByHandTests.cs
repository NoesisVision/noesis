using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class HandlersRegisteredByHandTests
{
    [Fact]
    public async Task AnEventHandlerRegisteredByHandStopsTheStartupWhereverItIsRegistered()
    {
        var before = await RefusedStart(services => services
            .AddScoped<Application.EventHandler<Paid>, Invoicing>()
            .DecorateEventHandlersOutermostFirst(typeof(LoggedEvent<>)));
        var after = await RefusedStart(services => services
            .DecorateEventHandlersOutermostFirst(typeof(LoggedEvent<>))
            .AddScoped<Application.EventHandler<Paid>, Invoicing>());

        Assert.Equal(
            "Handlers registered by hand get no decorators. Let AddEventHandlers or AddQueryHandlers register them:" +
            $"{Environment.NewLine} - {typeof(Application.EventHandler<Paid>)}: {typeof(Invoicing)}",
            before.Message);
        Assert.Equal(before.Message, after.Message);
    }

    [Fact]
    public async Task EachQueryHandlerRegisteredByHandIsNamed()
    {
        var refused = await RefusedStart(services => services
            .DecorateQueryHandlersOutermostFirst(typeof(LoggedQuery<,>))
            .AddScoped<QueryHandler<Total, int>>(_ => new TotalHandler())
            .AddSingleton<QueryHandler<Name, string>>(new NameHandler()));

        Assert.Contains($" - {typeof(QueryHandler<Total, int>)}{Environment.NewLine}", refused.Message);
        Assert.EndsWith($" - {typeof(QueryHandler<Name, string>)}: {typeof(NameHandler)}", refused.Message);
    }

    [Fact]
    public async Task AnOpenGenericHandlerRegisteredByHandStopsTheStartup()
    {
        var refused = await RefusedStart(services => services
            .DecorateEventHandlersOutermostFirst(typeof(LoggedEvent<>))
            .AddScoped(typeof(Application.EventHandler<>), typeof(Audit<>)));

        Assert.EndsWith($": {typeof(Audit<>)}", refused.Message);
    }

    [Fact]
    public async Task AHandlerThatReplacesOneOfTheToolkitStopsTheStartup()
    {
        var refused = await RefusedStart(services => services
            .AddQueryHandlers(typeof(HandlersRegisteredByHandTests).Assembly)
            .DecorateQueryHandlersOutermostFirst(typeof(LoggedQuery<,>))
            .Replace(ServiceDescriptor.Scoped<QueryHandler<Total, int>, TotalHandler>()));

        Assert.EndsWith($" - {typeof(QueryHandler<Total, int>)}: {typeof(TotalHandler)}", refused.Message);
    }

    [Fact]
    public async Task HandlersOfTheToolkitStart()
    {
        await Start(services => services
            .AddEventHandlers(typeof(HandlersRegisteredByHandTests).Assembly)
            .AddQueryHandlers(typeof(HandlersRegisteredByHandTests).Assembly)
            .DecorateEventHandlersOutermostFirst(typeof(LoggedEvent<>))
            .DecorateQueryHandlersOutermostFirst(typeof(LoggedQuery<,>)));
    }

    [Fact]
    public async Task AHandlerRegisteredByHandStartsWhenNoDecoratorIsForIt()
    {
        await Start(services => services
            .AddScoped<Application.EventHandler<Paid>, Invoicing>()
            .AddScoped<QueryHandler<Total, int>, TotalHandler>()
            .AddKeyedScoped<QueryHandler<Name, string>, NameHandler>("undecorated"));
        await Start(services => services
            .AddScoped<Application.EventHandler<Paid>, Invoicing>()
            .AddScoped<QueryHandler<Total, int>, TotalHandler>()
            .AddKeyedScoped<Application.EventHandler<Shipped>, Shipments>("undecorated")
            .DecorateEventHandlersOutermostFirst(typeof(LoggedShipment<>)));
    }

    private static Task<InvalidOperationException> RefusedStart(Action<IServiceCollection> register) =>
        Assert.ThrowsAsync<InvalidOperationException>(() => Start(register));

    private static async Task Start(Action<IServiceCollection> register)
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        register(builder.Services);
        using var host = builder.Build();

        await host.StartAsync(TestContext.Current.CancellationToken);
        await host.StopAsync(TestContext.Current.CancellationToken);
    }

    private interface Shipment : Event;

    private sealed record Paid : Event;

    private sealed record Shipped : Shipment;

    private sealed record Total : Query;

    private sealed record Name : Query;

    private sealed class Invoicing : Application.EventHandler<Paid>
    {
        public Task Handle(Paid paid) => Task.CompletedTask;
    }

    private sealed class Shipments : Application.EventHandler<Shipped>
    {
        public Task Handle(Shipped shipped) => Task.CompletedTask;
    }

    private sealed class Audit<TEvent> : Application.EventHandler<TEvent>
        where TEvent : Event
    {
        public Task Handle(TEvent @event) => Task.CompletedTask;
    }

    private sealed class TotalHandler : QueryHandler<Total, int>
    {
        public Task<int> Handle(Total query) => Task.FromResult(7);
    }

    private sealed class NameHandler : QueryHandler<Name, string>
    {
        public Task<string> Handle(Name query) => Task.FromResult("Ann");
    }

    private sealed class LoggedEvent<TEvent>(Application.EventHandler<TEvent> inner) : Application.EventHandler<TEvent>
        where TEvent : Event
    {
        public Task Handle(TEvent @event) => inner.Handle(@event);
    }

    private sealed class LoggedShipment<TEvent>(Application.EventHandler<TEvent> inner) : Application.EventHandler<TEvent>
        where TEvent : Shipment
    {
        public Task Handle(TEvent @event) => inner.Handle(@event);
    }

    private sealed class LoggedQuery<TQuery, TResult>(QueryHandler<TQuery, TResult> inner) : QueryHandler<TQuery, TResult>
        where TQuery : Query
    {
        public Task<TResult> Handle(TQuery query) => inner.Handle(query);
    }
}
