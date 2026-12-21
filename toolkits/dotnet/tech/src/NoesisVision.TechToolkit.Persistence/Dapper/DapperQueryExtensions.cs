using System.Data.Common;
using Dapper;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>
/// Runs a query on a connection of its own, outside the scope's transaction, and returns the connection to the pool. The
/// scope's token cancels it.
/// </summary>
[TechnicalService]
public static class DapperQueryExtensions
{
    extension(DatabaseConnections connections)
    {
        public Task<IReadOnlyList<T>> Query<T>(string sql, object? parameters = null) =>
            connections.Run<IReadOnlyList<T>>(sql, parameters, async (connection, command) =>
                (await connection.QueryAsync<T>(command)).AsList());

        public Task<T?> QuerySingleOrDefault<T>(string sql, object? parameters = null) =>
            connections.Run(sql, parameters, (connection, command) => connection.QuerySingleOrDefaultAsync<T>(command));

        public Task<T?> ExecuteScalar<T>(string sql, object? parameters = null) =>
            connections.Run(sql, parameters, (connection, command) => connection.ExecuteScalarAsync<T>(command));

        /// <summary>
        /// Runs several <c>select</c>s in one round trip. They can see different data when another request saves in between.
        /// </summary>
        public Task<TResult> QueryMultiple<TResult>(string sql, object? parameters, Func<SqlMapper.GridReader, Task<TResult>> read) =>
            connections.Run(sql, parameters, async (connection, command) =>
            {
                await using var results = await connection.QueryMultipleAsync(command);
                return await read(results);
            });

        private async Task<TResult> Run<TResult>(
            string sql, object? parameters, Func<DbConnection, CommandDefinition, Task<TResult>> query)
        {
            await using var connection = await connections.Open();
            return await query(connection, new CommandDefinition(sql, parameters, cancellationToken: connections.Cancellation));
        }
    }
}
