using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class EventHandlerRegistrationTests
{
    private static readonly System.Reflection.Assembly Module = typeof(EventHandlerRegistrationTests).Assembly;

    [Fact]
    public async Task EveryHandlerOfAnEventIsRegistered()
    {
        var calls = new Calls();
        using var container = new ServiceCollection().AddSingleton(calls).AddEventHandlers(Module).BuildServiceProvider();

        await Publish(container, new Paid());

        Assert.Equal(["Invoice Paid", "Ship Paid"], calls.Order());
    }

    [Fact]
    public async Task AHandlerOfTwoEventsIsRegisteredForBoth()
    {
        var calls = new Calls();
        using var container = new ServiceCollection().AddSingleton(calls).AddEventHandlers(Module).BuildServiceProvider();

        await Publish(container, new Refunded());

        Assert.Equal(["Invoice Refunded"], calls);
    }

    [Fact]
    public void HandlersAreScopedAndRegisteringThemAgainAddsNothing()
    {
        var services = new ServiceCollection().AddEventHandlers(Module);
        var registered = services.ToList();

        services.AddEventHandlers(Module);

        Assert.Equal(registered, services);
        Assert.All(services, service => Assert.Equal(ServiceLifetime.Scoped, service.Lifetime));
    }

    [Fact]
    public async Task EachHandlerIsDecoratedOnItsOwnTheFirstDecoratorOutermost()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddScoped<Application.EventHandler<Paid>, Invoicing>()
            .AddScoped<Application.EventHandler<Paid>, Delivery>()
            .DecorateEventHandlersOutermostFirst(typeof(Outer<>), typeof(Inner<>))
            .BuildServiceProvider();

        await Publish(container, new Paid());

        Assert.Equal(["Outer", "Inner", "Invoice Paid", "Outer", "Inner", "Ship Paid"], calls);
    }

    [Fact]
    public async Task HandlersAddedAgainAfterTheirDecoratorsAreRegisteredAndDecoratedOnce()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddEventHandlers(Module)
            .DecorateEventHandlersOutermostFirst(typeof(Outer<>))
            .AddEventHandlers(Module)
            .BuildServiceProvider();

        await Publish(container, new Refunded());

        Assert.Equal(["Outer", "Invoice Refunded"], calls);
    }

    [Fact]
    public void ADecoratorOfCommandHandlersIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().DecorateEventHandlersOutermostFirst(typeof(OfCommands<>)));

        Assert.Equal(
            $"{typeof(OfCommands<>)} cannot decorate event handlers: it must be an open generic class implementing " +
            "EventHandler`1 with its own type parameters, in their order.",
            refused.Message);
    }

    private static async Task Publish<TEvent>(IServiceProvider services, TEvent @event)
        where TEvent : Event
    {
        foreach (var handler in services.GetServices<Application.EventHandler<TEvent>>())
            await handler.Handle(@event);
    }

    private sealed class Calls : List<string>;

    private sealed record Paid : Event;

    private sealed record Refunded : Event;

    private sealed class Invoicing(Calls calls) : Application.EventHandler<Paid>, Application.EventHandler<Refunded>
    {
        public Task Handle(Paid paid) => Called(calls, "Invoice Paid");

        public Task Handle(Refunded refunded) => Called(calls, "Invoice Refunded");

        // With two events, the compiler cannot choose between the two default implementations.
        Task MessageHandler.Handle(Message message) => message switch
        {
            Paid paid => Handle(paid),
            Refunded refunded => Handle(refunded),
            _ => throw new DesignError($"{message.GetType().Name} is incompatible with {nameof(Invoicing)}")
        };
    }

    private sealed class Delivery(Calls calls) : Application.EventHandler<Paid>
    {
        public Task Handle(Paid paid) => Called(calls, "Ship Paid");
    }

    private sealed class Outer<TEvent>(Application.EventHandler<TEvent> inner, Calls calls) : Application.EventHandler<TEvent>
        where TEvent : Event
    {
        public Task Handle(TEvent @event)
        {
            calls.Add("Outer");
            return inner.Handle(@event);
        }
    }

    private sealed class Inner<TEvent>(Application.EventHandler<TEvent> inner, Calls calls) : Application.EventHandler<TEvent>
        where TEvent : Event
    {
        public Task Handle(TEvent @event)
        {
            calls.Add("Inner");
            return inner.Handle(@event);
        }
    }

    private sealed class OfCommands<TCommand>(CommandHandler<TCommand> inner) : CommandHandler<TCommand>
        where TCommand : Command
    {
        public Task Handle(TCommand command) => inner.Handle(command);
    }

    private static Task Called(Calls calls, string call)
    {
        calls.Add(call);
        return Task.CompletedTask;
    }
}
