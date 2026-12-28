using System.Numerics;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>Arithmetic of numbers. An integer divided by an integer is an integer, as in SQL.</summary>
[TechnicalService]
public static class NumberOperators
{
    extension<T>(SqlExpression<T>) where T : INumber<T>
    {
        public static SqlExpression<T> operator +(SqlExpression<T> left, SqlExpression<T> right) =>
            Operators.OfOneType(left, "+", right, Precedence.Additive);

        public static SqlExpression<T> operator -(SqlExpression<T> left, SqlExpression<T> right) =>
            Operators.OfOneType(left, "-", right, Precedence.Additive);

        public static SqlExpression<T> operator *(SqlExpression<T> left, SqlExpression<T> right) =>
            Operators.OfOneType(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<T> operator /(SqlExpression<T> left, SqlExpression<T> right) =>
            Operators.OfOneType(left, "/", right, Precedence.Multiplicative);

        public static SqlExpression<T> operator %(SqlExpression<T> left, SqlExpression<T> right) =>
            Operators.OfOneType(left, "%", right, Precedence.Multiplicative);

        public static SqlExpression<T> operator -(SqlExpression<T> operand) =>
            new($"-{operand.Above(Precedence.Unary)}", Precedence.Unary);
    }

    extension<TInteger, TFraction>(SqlExpression<TInteger>)
        where TInteger : IBinaryInteger<TInteger>
        where TFraction : IFloatingPoint<TFraction>
    {
        public static SqlExpression<TFraction> operator +(SqlExpression<TInteger> left, SqlExpression<TFraction> right) =>
            Operators.Binary<TFraction>(left, "+", right, Precedence.Additive);

        public static SqlExpression<TFraction> operator +(SqlExpression<TFraction> left, SqlExpression<TInteger> right) =>
            Operators.Binary<TFraction>(left, "+", right, Precedence.Additive);

        public static SqlExpression<TFraction> operator -(SqlExpression<TInteger> left, SqlExpression<TFraction> right) =>
            Operators.Binary<TFraction>(left, "-", right, Precedence.Additive);

        public static SqlExpression<TFraction> operator -(SqlExpression<TFraction> left, SqlExpression<TInteger> right) =>
            Operators.Binary<TFraction>(left, "-", right, Precedence.Additive);

        public static SqlExpression<TFraction> operator *(SqlExpression<TInteger> left, SqlExpression<TFraction> right) =>
            Operators.Binary<TFraction>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<TFraction> operator *(SqlExpression<TFraction> left, SqlExpression<TInteger> right) =>
            Operators.Binary<TFraction>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<TFraction> operator /(SqlExpression<TInteger> left, SqlExpression<TFraction> right) =>
            Operators.Binary<TFraction>(left, "/", right, Precedence.Multiplicative);

        public static SqlExpression<TFraction> operator /(SqlExpression<TFraction> left, SqlExpression<TInteger> right) =>
            Operators.Binary<TFraction>(left, "/", right, Precedence.Multiplicative);
    }
}
