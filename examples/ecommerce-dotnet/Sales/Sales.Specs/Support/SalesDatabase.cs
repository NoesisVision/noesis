using MyCompany.ECommerce.Sales.Specs.Support;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(SalesDatabase))]

namespace MyCompany.ECommerce.Sales.Specs.Support;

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
