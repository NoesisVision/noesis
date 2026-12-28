using System.Data.Common;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Configuration;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
public static class DI
{
    /// <summary>How many statements a connection keeps prepared, unless the connection string sets it.</summary>
    internal const int DefaultMaxAutoPrepare = 100;

    /// <summary>
    /// How many connections the pool opens, unless the connection string sets it. PostgreSQL accepts 100 by default, so
    /// three instances fit. Npgsql's default is 100.
    /// </summary>
    internal const int DefaultMaxPoolSize = 30;

    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Registers the unit of work and a PostgreSQL data source for <see cref="ConnectionStrings.Database"/>. The pool
        /// opens at most 30 connections, unless the connection string sets <c>Maximum Pool Size</c>.
        /// </summary>
        /// <param name="dataSourceName">Names the connection pool in telemetry.</param>
        /// <param name="configure">Maps more types, e.g. <c>dataSource =&gt; dataSource.MapNodaTime()</c>.</param>
        public WebApplicationBuilder AddTransactions(string dataSourceName, Action<NpgsqlDataSourceBuilder>? configure = null)
        {
            var services = builder.Services;

            services.AddValidatedOptions<ConnectionStrings>(ConnectionStrings.SectionName);
            services.AddValidatedOptions<UnitOfWorkOptions>("Transactions");

            services.AddSingleton(provider =>
            {
                var connectionString = provider.GetRequiredService<IOptions<ConnectionStrings>>().Value.Database;
                var dataSource = new NpgsqlDataSourceBuilder(connectionString) { Name = dataSourceName };

                SetConnectionDefaults(dataSource.ConnectionStringBuilder, connectionString);
                configure?.Invoke(dataSource);

                return dataSource
                    .UseLoggerFactory(provider.GetRequiredService<ILoggerFactory>())
                    .Build();
            });
            services.AddSingleton<DbDataSource>(provider => provider.GetRequiredService<NpgsqlDataSource>());

            services.AddUnitOfWork();

            return builder;
        }
    }

    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers <see cref="UnitOfWork"/>, <see cref="TransactionProvider"/> and <see cref="DatabaseConnections"/>.
        /// Needs a registered <see cref="DbDataSource"/>. <see cref="AddTransactions"/> registers all of them.
        /// Can be called more than once.
        /// </summary>
        public IServiceCollection AddUnitOfWork()
        {
            services.AddOptions<UnitOfWorkOptions>();
            services.AddScopeCancellation();

            services.TryAddScoped(provider => new ScopeTransaction(
                provider.GetRequiredService<DbDataSource>(),
                provider.GetRequiredService<IOptions<UnitOfWorkOptions>>(),
                (ILogger?)provider.GetService<ILogger<ScopeTransaction>>() ?? NullLogger.Instance,
                provider.GetRequiredService<CancellationProvider>()));
            services.TryAddScoped<TransactionProvider>(provider => provider.GetRequiredService<ScopeTransaction>());
            services.TryAddScoped<UnitOfWork>(provider => provider.GetRequiredService<ScopeTransaction>());
            services.TryAddScoped<DatabaseConnections>(provider => new DataSourceConnections(
                provider.GetRequiredService<DbDataSource>(),
                provider.GetRequiredService<CancellationProvider>()));

            return services;
        }
    }

    /// <summary>
    /// Limits the pool and turns on Npgsql's automatic prepared statements, unless the connection string sets them. PgBouncer in transaction
    /// mode supports them from 1.21 (<c>max_prepared_statements</c>). With an older one, set <c>Max Auto Prepare=0</c>.
    /// </summary>
    internal static void SetConnectionDefaults(NpgsqlConnectionStringBuilder settings, string connectionString)
    {
        var keywords = new DbConnectionStringBuilder { ConnectionString = connectionString }.Keys
            .Cast<string>()
            .Select(keyword => keyword.Replace(" ", ""))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        if (!keywords.Contains("MaxAutoPrepare"))
            settings.MaxAutoPrepare = DefaultMaxAutoPrepare;
        if (!keywords.Contains("AutoPrepareMinUsages"))
            settings.AutoPrepareMinUsages = 2;
        if (!keywords.Contains("MaximumPoolSize") && !keywords.Contains("MaxPoolSize"))
            settings.MaxPoolSize = Math.Max(DefaultMaxPoolSize, settings.MinPoolSize);
    }
}
