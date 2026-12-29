using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class Operators
{
    public static SqlExpression<bool> Compare(
        SqlExpression left, string symbol, SqlExpression right, Precedence precedence = Precedence.Comparison)
    {
        if (left is null || right is null)
            throw new DesignError("An expression cannot be compared with the null of C#. Call IsNull() or IsNotNull().");
        if (precedence != Precedence.Is)
            RefuseNull(left, right);

        var (first, second) = WithoutNeedlessTypes(left, right);
        return new($"{first.Above(precedence)} {symbol} {second.Above(precedence)}", precedence);
    }

    /// <summary>Nothing is equal to the null of SQL, greater or less, so a condition with it finds no row.</summary>
    public static void RefuseNull(params ReadOnlySpan<SqlExpression> compared)
    {
        foreach (var expression in compared)
            if (expression.Text == "null")
                throw new DesignError("Nothing is equal to Null, greater or less. Call IsNull() or IsNotNull().");
    }

    public static SqlExpression<T> OfOneType<T>(SqlExpression<T> left, string symbol, SqlExpression<T> right, Precedence precedence)
    {
        var (first, second) = WithoutNeedlessTypes(left, right);
        return Binary<T>(first, symbol, second, precedence);
    }

    public static SqlExpression<TResult> Binary<TResult>(
        SqlExpression left, string symbol, SqlExpression right, Precedence precedence = Precedence.Other) =>
        new($"{left.AtLeast(precedence)} {symbol} {right.Above(precedence)}", precedence);

    public static SqlExpression<bool> Match(SqlExpression left, string keyword, SqlExpression right) =>
        new($"{left.Above(Precedence.Pattern)} {keyword} {right.Above(Precedence.Pattern)}", Precedence.Pattern);

    public static SqlExpression<bool> Postfix(SqlExpression operand, string keyword) =>
        new($"{operand.Above(Precedence.Is)} {keyword}", Precedence.Is);

    private static (SqlExpression, SqlExpression) WithoutNeedlessTypes(SqlExpression left, SqlExpression right) =>
        IsLiteral(left) == IsLiteral(right) ? (left, right) : (left.Untyped, right.Untyped);

    private static bool IsLiteral(SqlExpression expression) => !ReferenceEquals(expression, expression.Untyped);
}
