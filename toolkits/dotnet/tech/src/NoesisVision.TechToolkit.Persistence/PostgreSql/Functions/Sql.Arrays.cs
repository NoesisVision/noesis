namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary><c>array[a, b]</c>, of expressions. An array of constants is <c>Literal(new[] { 1, 2 })</c>.</summary>
    public static SqlExpression<T[]> ArrayOf<T>(SqlExpression<T> element, params SqlExpression<T>[] elements) =>
        new($"array[{Lists.Of(element, elements)}]");

    /// <summary><c>array(select …)</c></summary>
    public static SqlExpression<T[]> ArrayOf<T>(Query<T> query) => new($"array{query.InParentheses}");

    /// <summary>The number of elements, 0 for an empty array.</summary>
    public static SqlExpression<int> Cardinality<T>(SqlExpression<T[]> array) => Call<int>("cardinality", array);

    /// <summary>Where the element is, counted from 1, or null.</summary>
    public static SqlExpression<int> ArrayPosition<T>(SqlExpression<T[]> array, SqlExpression<T> element) =>
        Call<int>("array_position", array, element);

    public static SqlExpression<T[]> ArrayAppend<T>(SqlExpression<T[]> array, SqlExpression<T> element) =>
        Call<T[]>("array_append", array, element);

    public static SqlExpression<T[]> ArrayPrepend<T>(SqlExpression<T> element, SqlExpression<T[]> array) =>
        Call<T[]>("array_prepend", element, array);

    public static SqlExpression<T[]> ArrayRemove<T>(SqlExpression<T[]> array, SqlExpression<T> element) =>
        Call<T[]>("array_remove", array, element);

    public static SqlExpression<T[]> ArrayReplace<T>(SqlExpression<T[]> array, SqlExpression<T> old, SqlExpression<T> @new) =>
        Call<T[]>("array_replace", array, old, @new);

    public static SqlExpression<string> ArrayToString<T>(SqlExpression<T[]> array, SqlExpression<string> separator) =>
        Call<string>("array_to_string", array, separator);

    public static SqlExpression<string[]> StringToArray(SqlExpression<string> text, SqlExpression<string> separator) =>
        Call<string[]>("string_to_array", text, separator);
}
