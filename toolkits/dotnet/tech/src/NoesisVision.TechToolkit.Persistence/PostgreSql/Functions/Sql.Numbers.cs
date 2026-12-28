using System.Numerics;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static SqlExpression<T> Abs<T>(SqlExpression<T> number) where T : INumber<T> => Call<T>("abs", number);

    public static SqlExpression<T> Ceiling<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("ceiling", number);

    public static SqlExpression<T> Floor<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("floor", number);

    public static SqlExpression<T> Round<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("round", number);

    public static SqlExpression<decimal> Round(SqlExpression<decimal> number, SqlExpression<int> places) =>
        Call<decimal>("round", number, places);

    public static SqlExpression<T> Trunc<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("trunc", number);

    public static SqlExpression<decimal> Trunc(SqlExpression<decimal> number, SqlExpression<int> places) =>
        Call<decimal>("trunc", number, places);

    public static SqlExpression<T> Sign<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("sign", number);

    public static SqlExpression<T> Sqrt<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("sqrt", number);

    public static SqlExpression<T> Power<T>(SqlExpression<T> number, SqlExpression<T> exponent) where T : IFloatingPoint<T> =>
        Call<T>("power", number, exponent);

    public static SqlExpression<T> Exp<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("exp", number);

    public static SqlExpression<T> Ln<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("ln", number);

    /// <summary>The logarithm to the base 10.</summary>
    public static SqlExpression<T> Log<T>(SqlExpression<T> number) where T : IFloatingPoint<T> => Call<T>("log", number);

    /// <summary>A number from 0 up to 1.</summary>
    public static SqlExpression<double> Random() => Call<double>("random");
}
