using System.Data.Common;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using NoesisVision.TechToolkit.Persistence.Transactions;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(Postgres))]

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>One database for all tests. They run in parallel, so each one creates its own rows.</summary>
public sealed class Postgres : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:19.0-trixie")
        .WithUsername("test")
        .WithPassword("test")
        .WithDatabase("persistence")
        .Build();

    private NpgsqlDataSource _dataSource = null!;

    private NpgsqlDataSource _nodaTimeDataSource = null!;

    public async ValueTask InitializeAsync()
    {
        // Maps section_number to SectionNumber.
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        await _container.StartAsync();
        _dataSource = NpgsqlDataSource.Create(_container.GetConnectionString());
        _nodaTimeDataSource = new NpgsqlDataSourceBuilder(_container.GetConnectionString()).MapNodaTime().Build();
        await Execute(Schema.Sql);
        await Execute(ShopSchema.Sql);
    }

    public async ValueTask DisposeAsync()
    {
        await _dataSource.DisposeAsync();
        await _nodaTimeDataSource.DisposeAsync();
        await _container.DisposeAsync();
    }

    public string ConnectionString => _container.GetConnectionString();

    public ServiceProvider Services(Action<IServiceCollection>? configure = null)
    {
        var services = new ServiceCollection()
            .AddSingleton<DbDataSource>(_dataSource)
            .AddUnitOfWork();
        configure?.Invoke(services);

        return services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
    }

    /// <summary>A separate connection pool, e.g. to count its connections.</summary>
    public NpgsqlDataSource NewDataSource(string applicationName, int maxPoolSize = 100) =>
        NpgsqlDataSource.Create(new NpgsqlConnectionStringBuilder(_container.GetConnectionString())
        {
            ApplicationName = applicationName,
            MaxPoolSize = maxPoolSize,
        }.ConnectionString);

    public async Task Execute(string sql, object? parameters = null)
    {
        await using var connection = await _dataSource.OpenConnectionAsync(TestContext.Current.CancellationToken);
        await connection.ExecuteAsync(new CommandDefinition(sql, parameters, cancellationToken: TestContext.Current.CancellationToken));
    }

    public async Task<T> Scalar<T>(string sql, object? parameters = null)
    {
        await using var connection = await _dataSource.OpenConnectionAsync(TestContext.Current.CancellationToken);

        return (await connection.ExecuteScalarAsync<T>(new CommandDefinition(sql, parameters, cancellationToken: TestContext.Current.CancellationToken)))!;
    }

    public async Task<T[]> Query<T>(string sql, object? parameters = null)
    {
        await using var connection = await _dataSource.OpenConnectionAsync(TestContext.Current.CancellationToken);

        return [.. await connection.QueryAsync<T>(new CommandDefinition(sql, parameters, cancellationToken: TestContext.Current.CancellationToken))];
    }

    /// <summary>A connection outside any unit of work. The caller must dispose it.</summary>
    public ValueTask<NpgsqlConnection> Open() => _dataSource.OpenConnectionAsync(TestContext.Current.CancellationToken);

    /// <summary>The same, of a data source that maps the types of NodaTime.</summary>
    public ValueTask<NpgsqlConnection> OpenWithNodaTime() => _nodaTimeDataSource.OpenConnectionAsync(TestContext.Current.CancellationToken);
}
