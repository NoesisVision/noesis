using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class TransactionalDecoratorTests(Postgres postgres)
{
    [Fact]
    public async Task A_use_case_that_completes_is_committed()
    {
        var id = Guid.NewGuid();
        await using var services = UseCases();
        await using var scope = services.CreateAsyncScope();

        await scope.Get<UseCase<AddCustomer, Guid>>()(new AddCustomer(id, Fail: false));

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task A_use_case_that_throws_is_rolled_back()
    {
        var id = Guid.NewGuid();
        await using var services = UseCases();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.Get<UseCase<AddCustomer, Guid>>()(new AddCustomer(id, Fail: true)));

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task A_command_handler_that_completes_is_committed()
    {
        var id = Guid.NewGuid();
        await using var services = CommandHandlers();
        await using var scope = services.CreateAsyncScope();

        await scope.Get<CommandHandler<AddCustomer, Guid>>().Handle(new AddCustomer(id, Fail: false));

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task A_command_handler_that_throws_is_rolled_back()
    {
        var id = Guid.NewGuid();
        await using var services = CommandHandlers();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() =>
            scope.Get<CommandHandler<AddCustomer, Guid>>().Handle(new AddCustomer(id, Fail: true)));

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task An_event_handler_that_completes_is_committed()
    {
        var id = Guid.NewGuid();
        await using var services = EventHandlers();
        await using var scope = services.CreateAsyncScope();

        await scope.Get<Application.EventHandler<CustomerRegistered>>().Handle(new CustomerRegistered(id, Fail: false));

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task An_event_handler_that_throws_is_rolled_back()
    {
        var id = Guid.NewGuid();
        await using var services = EventHandlers();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() =>
            scope.Get<Application.EventHandler<CustomerRegistered>>().Handle(new CustomerRegistered(id, Fail: true)));

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task An_event_handled_as_a_message_is_committed_too()
    {
        var id = Guid.NewGuid();
        await using var services = EventHandlers();
        await using var scope = services.CreateAsyncScope();
        MessageHandler handler = scope.Get<Application.EventHandler<CustomerRegistered>>();

        await handler.Handle(new CustomerRegistered(id, Fail: false));

        Assert.Equal(1, await CustomersWith(id));
    }

    private ServiceProvider UseCases() => postgres.Services(services => services
        .AddBehaviorsOf(typeof(CustomerService))
        .DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>)));

    private ServiceProvider CommandHandlers() => postgres.Services(services => services
        .AddCommandHandlers(typeof(TransactionalDecoratorTests).Assembly)
        .DecorateCommandHandlersOutermostFirst(typeof(TransactionalCommandHandler<>), typeof(TransactionalCommandHandler<,>)));

    private ServiceProvider EventHandlers() => postgres.Services(services => services
        .AddEventHandlers(typeof(TransactionalDecoratorTests).Assembly)
        .DecorateEventHandlersOutermostFirst(typeof(TransactionalEventHandler<>)));

    private Task<int> CustomersWith(Guid id) => postgres.Scalar<int>("select count(*)::int from customers where id = @id", new { id });

    private static async Task<Guid> Insert(TransactionProvider transaction, AddCustomer command)
    {
        var current = await transaction.GetCurrent();
        await current.ExecuteAsync("insert into customers values (@Id, 'Customer', null, 1)", new { command.Id }, CancellationToken.None);
        if (command.Fail)
            throw new InvalidTimeZoneException();

        return command.Id;
    }

    public sealed record AddCustomer(Guid Id, bool Fail) : Command;

    private static class CustomerService
    {
        public static UseCase<AddCustomer, Guid> Add(TransactionProvider transaction) => command => Insert(transaction, command);
    }

    private sealed class AddCustomerHandler(TransactionProvider transaction) : CommandHandler<AddCustomer, Guid>
    {
        public Task<Guid> Handle(AddCustomer command) => Insert(transaction, command);
    }

    public sealed record CustomerRegistered(Guid Id, bool Fail) : Event;

    private sealed class CustomerRegisteredHandler(TransactionProvider transaction) : Application.EventHandler<CustomerRegistered>
    {
        public Task Handle(CustomerRegistered registered) => Insert(transaction, new AddCustomer(registered.Id, registered.Fail));
    }
}
