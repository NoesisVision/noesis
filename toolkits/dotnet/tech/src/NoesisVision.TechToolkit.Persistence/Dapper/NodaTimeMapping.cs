using System.Data;
using Dapper;
using NodaTime;
using NoesisVision.Annotations.Logical;
using Npgsql;
using NpgsqlTypes;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

[TechnicalService]
public static class NodaTimeMapping
{
    /// <summary>
    /// Lets Npgsql and Dapper read and write the types of NodaTime: <see cref="Instant"/> is a <c>timestamptz</c>,
    /// <see cref="LocalDateTime"/> a <c>timestamp</c>, <see cref="LocalDate"/> a <c>date</c>, <see cref="LocalTime"/> a
    /// <c>time</c>, <see cref="Period"/> and <see cref="Duration"/> an <c>interval</c>. The settings of Dapper are those of
    /// the whole process.
    /// </summary>
    public static NpgsqlDataSourceBuilder MapNodaTime(this NpgsqlDataSourceBuilder dataSource)
    {
        Map<Instant>(NpgsqlDbType.TimestampTz);
        Map<LocalDateTime>(NpgsqlDbType.Timestamp);
        Map<LocalDate>(NpgsqlDbType.Date);
        Map<LocalTime>(NpgsqlDbType.Time);
        Map<Period>(NpgsqlDbType.Interval);
        Map<Duration>(NpgsqlDbType.Interval);
        dataSource.UseNodaTime();

        return dataSource;
    }

    private static void Map<T>(NpgsqlDbType type) => SqlMapper.AddTypeHandler(typeof(T), new NpgsqlValue<T>(type));

    // Not a SqlMapper.TypeHandler<T>, which is not asked about a parameter without a value. PostgreSQL then does not know
    // the type of the parameter in "@From is null or placed_on >= @From".
    private sealed class NpgsqlValue<T>(NpgsqlDbType type) : SqlMapper.ITypeHandler
    {
        public void SetValue(IDbDataParameter parameter, object value)
        {
            ((NpgsqlParameter)parameter).NpgsqlDbType = type;
            parameter.Value = value;
        }

        public object? Parse(Type destinationType, object value) =>
            value is Period period && typeof(T) == typeof(Duration) ? period.ToDuration() : (T)value;
    }
}
