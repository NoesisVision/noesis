using System.Data;
using Dapper;
using NodaTime;
using NoesisVision.Annotations.Logical;
using Npgsql;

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
        SqlMapper.AddTypeHandler(new NpgsqlValue<Instant>());
        SqlMapper.AddTypeHandler(new NpgsqlValue<LocalDateTime>());
        SqlMapper.AddTypeHandler(new NpgsqlValue<LocalDate>());
        SqlMapper.AddTypeHandler(new NpgsqlValue<LocalTime>());
        SqlMapper.AddTypeHandler(new NpgsqlValue<Period>());
        SqlMapper.AddTypeHandler(new DurationOfPeriod());
        dataSource.UseNodaTime();

        return dataSource;
    }

    private class NpgsqlValue<T> : SqlMapper.TypeHandler<T>
    {
        public override void SetValue(IDbDataParameter parameter, T? value) => parameter.Value = (object?)value ?? DBNull.Value;

        public override T? Parse(object value) => (T)value;
    }

    private sealed class DurationOfPeriod : NpgsqlValue<Duration>
    {
        public override Duration Parse(object value) => value is Period period ? period.ToDuration() : base.Parse(value);
    }
}
