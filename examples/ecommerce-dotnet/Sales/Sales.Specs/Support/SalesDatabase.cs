using MyCompany.ECommerce.Sales.Specs.Support;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(SalesDatabase))]

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The database of the specs at API level: PostgreSQL in a container, one for the whole run. It starts with the first
/// application that needs it, so the other specs run without Docker.
/// </summary>
public sealed class SalesDatabase : IAsyncDisposable
{
    private readonly Lazy<Task<PostgreSqlContainer>> _container = new(Start);

    public async Task<string> GetConnectionString() => (await _container.Value).GetConnectionString();

    private static async Task<PostgreSqlContainer> Start()
    {
        var container = new PostgreSqlBuilder("postgres:19.0-trixie").Build();
        await container.StartAsync();
        var tables = await container.ExecScriptAsync(
            await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "SqlOrderRepository.sql")));
        Assert.True(tables.ExitCode == 0, tables.Stderr);
        return container;
    }

    public async ValueTask DisposeAsync()
    {
        if (_container.IsValueCreated)
            await (await _container.Value).DisposeAsync();
    }
}
