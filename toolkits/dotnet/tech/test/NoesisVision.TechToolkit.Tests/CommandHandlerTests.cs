using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class CommandHandlerTests
{
    [Fact]
    public void Every_handler_is_registered_scoped_as_the_handler_of_its_command()
    {
        var services = new ServiceCollection().AddCommandHandlers(typeof(CommandHandlerTests).Assembly);

        using var container = services.BuildServiceProvider();
        using var scope = container.CreateScope();
        using var otherScope = container.CreateScope();

        var handler = scope.ServiceProvider.GetRequiredService<CommandHandler<Ship>>();

        Assert.IsType<ShipHandler>(handler);
        Assert.IsType<WeighHandler>(scope.ServiceProvider.GetRequiredService<CommandHandler<Weigh, int>>());
        Assert.Same(handler, scope.ServiceProvider.GetRequiredService<CommandHandler<Ship>>());
        Assert.NotSame(handler, otherScope.ServiceProvider.GetRequiredService<CommandHandler<Ship>>());
    }

    [Fact]
    public void A_handler_registered_before_the_convention_conflicts_with_the_one_it_finds()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection()
            .AddScoped<CommandHandler<Ship>>(_ => new ShipHandler())
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly));

        Assert.Equal(
            $"Convention conflict: {typeof(CommandHandler<Ship>)} is implemented by {typeof(ShipHandler)} and by a " +
            "handler registered before it. Exactly one implementation is allowed.",
            refused.Message);
    }

    [Fact]
    public async Task The_first_decorator_is_the_outermost_for_handlers_with_and_without_result()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<>), typeof(Outer<,>), typeof(Inner<>), typeof(Inner<,>))
            .BuildServiceProvider();

        await container.GetRequiredService<CommandHandler<Ship>>().Handle(new Ship());
        var weight = await container.GetRequiredService<CommandHandler<Weigh, int>>().Handle(new Weigh());

        Assert.Equal(7, weight);
        Assert.Equal(["Outer Ship", "Inner Ship", "Outer Weigh", "Inner Weigh"], calls);
    }

    [Fact]
    public async Task Handlers_added_after_the_decorators_are_decorated_once_and_disposed_of()
    {
        var calls = new Calls();
        var services = new ServiceCollection()
            .AddSingleton(calls)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<>))
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<>), typeof(Inner<>));
        await using var container = services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });

        await using (var scope = container.CreateAsyncScope())
            await scope.ServiceProvider.GetRequiredService<CommandHandler<Track>>().Handle(new Track(calls));

        Assert.Equal(["Outer Track", "Inner Track", "Tracked", "Disposed TrackHandler"], calls);
    }

    [Fact]
    public void A_decorated_handler_found_again_is_named_in_the_conflict()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection()
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<>))
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly));

        Assert.StartsWith("Convention conflict", refused.Message);
    }

    [Fact]
    public void A_decorator_that_is_no_open_generic_handler_is_refused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection()
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<,>), typeof(ShipHandler)));

        Assert.Equal(
            $"{typeof(ShipHandler)} cannot decorate command handlers: it must be an open generic class implementing " +
            "CommandHandler`1 or CommandHandler`2 with its own type parameters, in their order.",
            refused.Message);
    }

    [Fact]
    public void A_decorator_whose_type_parameters_are_not_those_of_the_handler_is_refused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => new ServiceCollection()
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Swapped<,>)));

        Assert.StartsWith($"{typeof(Swapped<,>)} cannot decorate command handlers", refused.Message);
    }

    [Fact]
    public async Task A_decorator_leaves_the_handlers_its_type_constraints_exclude_as_they_are()
    {
        var calls = new Calls();
        using var container = new ServiceCollection()
            .AddSingleton(calls)
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(OnlyShipping<>))
            .BuildServiceProvider();

        await container.GetRequiredService<CommandHandler<Shipped>>().Handle(new Shipped());
        await container.GetRequiredService<CommandHandler<Ship>>().Handle(new Ship());

        Assert.Equal(["Shipping Shipped"], calls);
    }

    [Fact]
    public async Task The_scope_disposes_of_a_decorated_handler()
    {
        var calls = new Calls();
        var services = new ServiceCollection()
            .AddSingleton(calls)
            .AddCommandHandlers(typeof(CommandHandlerTests).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(Outer<>));
        await using var container = services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });

        await using (var scope = container.CreateAsyncScope())
            await scope.ServiceProvider.GetRequiredService<CommandHandler<Track>>().Handle(new Track(calls));

        Assert.Equal(["Outer Track", "Tracked", "Disposed TrackHandler"], calls);
    }

    [Fact]
    public async Task Verification_names_every_command_without_a_handler_and_no_other()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services.AddCommandHandlers(typeof(CommandHandlerTests).Assembly);
        await using var app = builder.Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            app.VerifyCommandHandlers(typeof(CommandHandlerTests).Assembly));

        Assert.Contains(typeof(CommandHandler<Insure>).ToString(), refused.Message);
        Assert.DoesNotContain(typeof(CommandHandler<Ship>).ToString(), refused.Message);
        Assert.DoesNotContain(typeof(CommandHandler<Weigh, int>).ToString(), refused.Message);
    }

    private sealed record Ship : Command;

    private sealed record Weigh : Command;

    private sealed record Insure : Command;

    private sealed record Track(Calls Calls) : Command;

    private interface Shipping;

    private sealed record Shipped : Command, Shipping;

    private sealed class ShipHandler : CommandHandler<Ship>
    {
        public Task Handle(Ship command) => Task.CompletedTask;
    }

    private sealed class WeighHandler : CommandHandler<Weigh, int>
    {
        public Task<int> Handle(Weigh command) => Task.FromResult(7);
    }

    private sealed class TrackHandler : CommandHandler<Track>, IDisposable
    {
        private Calls? calls;

        public Task Handle(Track command)
        {
            calls = command.Calls;
            calls.Add("Tracked");
            return Task.CompletedTask;
        }

        public void Dispose() => calls?.Add("Disposed TrackHandler");
    }

    private sealed class ShippedHandler : CommandHandler<Shipped>
    {
        public Task Handle(Shipped command) => Task.CompletedTask;
    }

    private sealed class OnlyShipping<TCommand>(CommandHandler<TCommand> inner, Calls calls) : CommandHandler<TCommand>
        where TCommand : Command, Shipping
    {
        public Task Handle(TCommand command)
        {
            calls.Add($"Shipping {typeof(TCommand).Name}");
            return inner.Handle(command);
        }
    }

    private sealed class Swapped<TResult, TCommand>(CommandHandler<TCommand, TResult> inner) : CommandHandler<TCommand, TResult>
        where TCommand : Command
    {
        public Task<TResult> Handle(TCommand command) => inner.Handle(command);
    }

    private sealed class Calls : List<string>;

    private sealed class Outer<TCommand>(CommandHandler<TCommand> inner, Calls calls) : CommandHandler<TCommand>
        where TCommand : Command
    {
        public Task Handle(TCommand command)
        {
            calls.Add($"Outer {typeof(TCommand).Name}");
            return inner.Handle(command);
        }
    }

    private sealed class Outer<TCommand, TResult>(CommandHandler<TCommand, TResult> inner, Calls calls) : CommandHandler<TCommand, TResult>
        where TCommand : Command
    {
        public Task<TResult> Handle(TCommand command)
        {
            calls.Add($"Outer {typeof(TCommand).Name}");
            return inner.Handle(command);
        }
    }

    private sealed class Inner<TCommand>(CommandHandler<TCommand> inner, Calls calls) : CommandHandler<TCommand>
        where TCommand : Command
    {
        public Task Handle(TCommand command)
        {
            calls.Add($"Inner {typeof(TCommand).Name}");
            return inner.Handle(command);
        }
    }

    private sealed class Inner<TCommand, TResult>(CommandHandler<TCommand, TResult> inner, Calls calls) : CommandHandler<TCommand, TResult>
        where TCommand : Command
    {
        public Task<TResult> Handle(TCommand command)
        {
            calls.Add($"Inner {typeof(TCommand).Name}");
            return inner.Handle(command);
        }
    }
}
