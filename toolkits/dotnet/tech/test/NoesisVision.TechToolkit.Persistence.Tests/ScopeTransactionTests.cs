using System.Data;
using System.Data.Common;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class ScopeTransactionTests(Postgres postgres)
{
    [Fact]
    public void Registering_the_unit_of_work_again_adds_nothing()
    {
        var services = new ServiceCollection().AddUnitOfWork();
        var registered = services.ToList();

        services.AddUnitOfWork();

        Assert.Equal(registered, services);
    }

    [Fact]
    public async Task A_scope_opens_no_connection_until_the_transaction_is_used()
    {
        var name = $"lazy-{Guid.NewGuid():N}";
        await using var dataSource = postgres.NewDataSource(name);
        await using var services = new ServiceCollection().AddSingleton<DbDataSource>(dataSource).AddUnitOfWork().BuildServiceProvider();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();

        var before = await Connections(name);
        await transaction.GetCurrent();
        var after = await Connections(name);

        Assert.Equal((0, 1), (before, after));
    }

    [Fact]
    public async Task Every_use_in_one_transaction_gets_the_same_transaction()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();

        await scope.InUnitOfWork(async () => Assert.Same(await transaction.GetCurrent(), await transaction.GetCurrent()));
    }

    [Fact]
    public async Task The_same_instance_is_the_current_transaction_and_the_unit_of_work()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        Assert.Same(scope.Get<TransactionProvider>(), scope.Get<UnitOfWork>());
    }

    [Fact]
    public async Task A_completed_unit_of_work_is_committed()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await scope.InUnitOfWork(() => InsertCustomer(scope, id));

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task A_unit_of_work_that_throws_is_rolled_back()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, id);
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task A_nested_unit_of_work_joins_the_outer_one_and_only_the_outer_one_commits()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await scope.InUnitOfWork(() => InsertCustomer(scope, id));
            Assert.Equal(0, await CustomersWith(id));
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task The_outer_unit_of_work_commits_what_the_nested_ones_wrote()
    {
        var (first, second) = (Guid.NewGuid(), Guid.NewGuid());
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await scope.InUnitOfWork(async () =>
        {
            await scope.InUnitOfWork(() => InsertCustomer(scope, first));
            await scope.InUnitOfWork(() => InsertCustomer(scope, second));
        });

        Assert.Equal((1, 1), (await CustomersWith(first), await CustomersWith(second)));
    }

    [Fact]
    public async Task A_unit_of_work_that_goes_on_after_a_failed_command_is_not_committed_and_says_so()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var calls = 0;

        var failure = await Assert.ThrowsAsync<PostgresException>(() => scope.InUnitOfWork(async () =>
        {
            scope.Get<TransactionProvider>().OnRollback(() => calls++);
            await InsertCustomer(scope, id);
            await Assert.ThrowsAsync<PostgresException>(() => InsertCustomer(scope, id));
        }));

        Assert.Equal(PostgresErrorCodes.InFailedSqlTransaction, failure.SqlState);
        Assert.Equal((0, 1), (await CustomersWith(id), calls));
    }

    [Fact]
    public async Task A_unit_of_work_is_not_committed_after_a_nested_one_failed()
    {
        var (outer, nested) = (Guid.NewGuid(), Guid.NewGuid());
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, outer);
            await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
            {
                await InsertCustomer(scope, nested);
                throw new InvalidTimeZoneException();
            }));
        }));

        Assert.Equal((0, 0), (await CustomersWith(outer), await CustomersWith(nested)));
    }

    [Fact]
    public async Task A_unit_of_work_that_ends_before_a_nested_one_is_a_design_error_and_commits_nothing()
    {
        var id = Guid.NewGuid();
        var outerEnded = new TaskCompletionSource();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var nested = Task.CompletedTask;

        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, id);
            nested = scope.InUnitOfWork(() => outerEnded.Task);
        }));
        outerEnded.SetResult();
        await nested;

        Assert.Equal(0, await CustomersWith(id));
    }

    [Fact]
    public async Task After_a_unit_of_work_ended_before_a_nested_one_the_scope_accepts_no_more_writes()
    {
        var outerEnded = new TaskCompletionSource();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var nested = Task.CompletedTask;

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(() =>
        {
            nested = scope.InUnitOfWork(async () =>
            {
                await outerEnded.Task;
                await InsertCustomer(scope, Guid.NewGuid());
            });
            throw new InvalidTimeZoneException();
        }));
        outerEnded.SetResult();

        await Assert.ThrowsAsync<DesignError>(() => nested);
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => InsertCustomer(scope, Guid.NewGuid())));
    }

    [Fact]
    public async Task A_unit_of_work_that_starts_while_another_one_commits_is_refused_and_the_other_one_is_committed()
    {
        var (table, key, id) = ($"slow_commit_{Guid.NewGuid():N}", Random.Shared.Next(), Guid.NewGuid());
        await postgres.Execute(
            $"create table {table} (id int); " +
            $"create function {table}() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock({key}); return null; end $$; " +
            $"create constraint trigger waits after insert on {table} deferrable initially deferred for each row execute function {table}()");
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        await using var blocker = await postgres.Open();
        await blocker.ExecuteAsync($"select pg_advisory_lock({key})");

        var committing = scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, id);
            await (await scope.Get<TransactionProvider>().GetCurrent()).ExecuteAsync($"insert into {table} values (1)", null, CancellationToken.None);
        });
        while (await postgres.Scalar<int>("select count(*)::int from pg_locks where locktype = 'advisory' and not granted and objid = @key::oid", new { key = (long)key }) == 0)
            await Task.Delay(10, TestContext.Current.CancellationToken);
        await Assert.ThrowsAsync<DesignError>(() => scope.InUnitOfWork(() => Task.CompletedTask));
        await blocker.ExecuteAsync($"select pg_advisory_unlock({key})");
        await committing;

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task A_unit_of_work_whose_work_ended_the_transaction_itself_is_refused()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var failure = await Assert.ThrowsAsync<PostgresException>(() => scope.InUnitOfWork(async () =>
            await (await scope.Get<TransactionProvider>().GetCurrent()).RollbackAsync()));

        Assert.Equal(PostgresErrorCodes.NoActiveSqlTransaction, failure.SqlState);
    }

    [Fact]
    public async Task A_unit_of_work_after_a_failed_one_commits()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(() =>
            scope.InUnitOfWork(() => throw new InvalidTimeZoneException())));
        await scope.InUnitOfWork(() => InsertCustomer(scope, id));

        Assert.Equal(1, await CustomersWith(id));
    }

    [Fact]
    public async Task Consecutive_units_of_work_get_a_transaction_each()
    {
        var (first, second) = (Guid.NewGuid(), Guid.NewGuid());
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await scope.InUnitOfWork(() => InsertCustomer(scope, first));
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, second);
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal((1, 0), (await CustomersWith(first), await CustomersWith(second)));
    }

    [Fact]
    public async Task A_rollback_is_reported_once_to_each_registered_delegate()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();
        var (calls, otherCalls) = (0, 0);
        Action rolledBack = () => calls++;

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await transaction.GetCurrent();
            Assert.True(transaction.OnRollback(rolledBack));
            Assert.False(transaction.OnRollback(rolledBack));
            transaction.OnRollback(() => otherCalls++);
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal((1, 1), (calls, otherCalls));
    }

    [Fact]
    public async Task A_commit_is_not_reported_as_a_rollback_and_ends_the_registration()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();
        var calls = 0;

        await scope.InUnitOfWork(async () =>
        {
            await transaction.GetCurrent();
            transaction.OnRollback(() => calls++);
        });
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await transaction.GetCurrent();
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal(0, calls);
    }

    [Fact]
    public async Task A_commit_that_fails_is_reported_as_a_rollback()
    {
        var table = $"deferred_{Guid.NewGuid():N}";
        await postgres.Execute($"create table {table} (id int unique deferrable initially deferred)");
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();
        var calls = 0;

        // The unique check runs at commit, so the commit fails.
        await Assert.ThrowsAsync<PostgresException>(() => scope.InUnitOfWork(async () =>
        {
            var current = await transaction.GetCurrent();
            transaction.OnRollback(() => calls++);
            await current.ExecuteAsync($"insert into {table} values (1), (1)", null, CancellationToken.None);
        }));

        Assert.Equal(1, calls);
    }

    [Fact]
    public async Task A_transaction_used_outside_of_a_unit_of_work_is_rolled_back_at_the_end_of_the_scope_with_a_warning()
    {
        var id = Guid.NewGuid();
        var logger = new RecordingLogger();
        await using var services = postgres.Services(services => services.AddSingleton<ILogger<ScopeTransaction>>(logger));
        var calls = 0;

        await using (var scope = services.CreateAsyncScope())
        {
            await InsertCustomer(scope, id);
            scope.Get<TransactionProvider>().OnRollback(() => calls++);
        }

        Assert.Equal((0, 1), (await CustomersWith(id), calls));
        Assert.StartsWith("The scope's transaction was used outside of a unit of work", Assert.Single(logger.Warnings));
    }

    [Fact]
    public async Task A_unit_of_work_that_throws_before_its_transaction_begins_is_reported_as_a_rollback()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();
        var calls = 0;

        await scope.InUnitOfWork(() => Task.FromResult(transaction.OnRollback(() => calls += 10)));
        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(() =>
        {
            transaction.OnRollback(() => calls++);
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal(1, calls);
    }

    [Theory]
    [InlineData(IsolationLevel.ReadCommitted, "read committed")]
    [InlineData(IsolationLevel.RepeatableRead, "repeatable read")]
    [InlineData(IsolationLevel.Serializable, "serializable")]
    public async Task The_transaction_runs_at_the_configured_isolation_level(IsolationLevel level, string expected)
    {
        await using var services = postgres.Services(services =>
            services.AddSingleton(Options.Create(new UnitOfWorkOptions { IsolationLevel = level })));
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();

        var actual = await scope.InUnitOfWork(async () =>
            await (await transaction.GetCurrent()).ExecuteScalarAsync<string>("select current_setting('transaction_isolation')", null, CancellationToken.None));

        Assert.Equal(expected, actual);
    }

    [Fact]
    public async Task The_token_of_the_scope_is_read_when_the_transaction_begins()
    {
        using var cancellation = new CancellationTokenSource();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var transaction = scope.Get<TransactionProvider>();

        // Bound after the provider is resolved, as in middleware.
        scope.Get<ScopeCancellation>().CancelWhen(cancellation.Token);
        await cancellation.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(async () => await transaction.GetCurrent());
    }

    [Fact]
    public async Task Work_still_running_when_the_shutdown_grace_period_ends_is_cancelled()
    {
        var lifetime = new ApplicationLifetime(NullLogger<ApplicationLifetime>.Instance);
        await using var services = postgres.Services(services => services
            .AddSingleton<IHostApplicationLifetime>(lifetime)
            .Configure<CancellationOptions>(options => options.ShutdownGracePeriod = TimeSpan.FromMilliseconds(200)));
        await using var scope = services.CreateAsyncScope();
        var transaction = await scope.Get<TransactionProvider>().GetCurrent();

        lifetime.StopApplication();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            transaction.ExecuteAsync("select pg_sleep(30)", null, scope.Get<CancellationProvider>().Token));
    }

    [Fact]
    public async Task Work_that_finishes_within_the_shutdown_grace_period_is_not_cancelled()
    {
        var lifetime = new ApplicationLifetime(NullLogger<ApplicationLifetime>.Instance);
        await using var services = postgres.Services(services => services
            .AddSingleton<IHostApplicationLifetime>(lifetime)
            .Configure<CancellationOptions>(options => options.ShutdownGracePeriod = TimeSpan.FromMinutes(1)));
        await using var scope = services.CreateAsyncScope();
        var token = scope.Get<CancellationProvider>().Token;

        lifetime.StopApplication();
        await scope.InUnitOfWork(async () =>
        {
            var transaction = await scope.Get<TransactionProvider>().GetCurrent();
            await transaction.ExecuteAsync("select pg_sleep(0.3)", null, token);
        });

        Assert.False(token.IsCancellationRequested);
    }

    [Fact]
    public async Task A_one_off_transaction_commits_on_its_own_connection_whatever_happens_to_the_scope()
    {
        var (inScope, oneOff) = (Guid.NewGuid(), Guid.NewGuid());
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();
        var connections = scope.Get<DatabaseConnections>();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.InUnitOfWork(async () =>
        {
            await InsertCustomer(scope, inScope);
            await connections.InTransaction(transaction => transaction.ExecuteAsync(
                "insert into customers values (@oneOff, 'one-off', null, 1)", new { oneOff }, CancellationToken.None));
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal((0, 1), (await CustomersWith(inScope), await CustomersWith(oneOff)));
    }

    [Fact]
    public async Task A_one_off_transaction_that_goes_on_after_a_failed_command_says_that_nothing_was_committed()
    {
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        var failure = await Assert.ThrowsAsync<PostgresException>(() => scope.Get<DatabaseConnections>().InTransaction(transaction =>
            Assert.ThrowsAsync<PostgresException>(() => transaction.ExecuteAsync("select 1 / 0", null, CancellationToken.None))));

        Assert.Equal(PostgresErrorCodes.InFailedSqlTransaction, failure.SqlState);
    }

    [Fact]
    public async Task A_one_off_transaction_that_throws_is_rolled_back()
    {
        var id = Guid.NewGuid();
        await using var services = postgres.Services();
        await using var scope = services.CreateAsyncScope();

        await Assert.ThrowsAsync<InvalidTimeZoneException>(() => scope.Get<DatabaseConnections>().InTransaction(async transaction =>
        {
            await transaction.ExecuteAsync("insert into customers values (@id, 'one-off', null, 1)", new { id }, CancellationToken.None);
            throw new InvalidTimeZoneException();
        }));

        Assert.Equal(0, await CustomersWith(id));
    }

    private static async Task InsertCustomer(AsyncServiceScope scope, Guid id)
    {
        var transaction = await scope.Get<TransactionProvider>().GetCurrent();
        await transaction.ExecuteAsync("insert into customers values (@id, 'Customer', null, 1)", new { id }, CancellationToken.None);
    }

    private Task<int> CustomersWith(Guid id) => postgres.Scalar<int>("select count(*)::int from customers where id = @id", new { id });

    private Task<int> Connections(string applicationName) =>
        postgres.Scalar<int>("select count(*)::int from pg_stat_activity where application_name = @applicationName", new { applicationName });

    private sealed class RecordingLogger : ILogger<ScopeTransaction>
    {
        public List<string> Warnings { get; } = [];

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (logLevel == LogLevel.Warning)
                Warnings.Add(formatter(state, exception));
        }
    }
}
