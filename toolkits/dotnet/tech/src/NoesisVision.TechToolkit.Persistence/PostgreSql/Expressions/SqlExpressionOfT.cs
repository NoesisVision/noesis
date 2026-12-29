using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// An expression whose value has the .NET type <typeparamref name="T"/>. A <typeparamref name="T"/> becomes a constant of
/// the SQL, properly quoted. A value that changes between executions is a parameter: <c>Param&lt;Guid&gt;("Id")</c>, and
/// one that the code does not fix is a compiler error, <c>SQL102</c>, unless <c>Literal(value)</c> says it is meant.
/// <para>
/// Any expression can be <c>null</c> in the database, so <typeparamref name="T"/> does not tell: a nullable column of
/// numbers is a <c>Column&lt;decimal&gt;</c>.
/// </para>
/// </summary>
[ValueObject]
public class SqlExpression<T> : SqlExpression
{
    internal SqlExpression(string text, Precedence precedence = Precedence.Primary) : base(text, precedence) { }

    internal override Type ValueType => typeof(T);

    [ConstantsOnly]
    public static implicit operator SqlExpression<T>(T value) => Literals.Of(value);

    public static implicit operator SqlExpression<T>(NullKeyword _) => new("null");

    public static implicit operator SqlExpression<T>(Query<T> query) => new(query.InParentheses);

    public static SqlExpression<bool> operator ==(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, "=", right);

    public static SqlExpression<bool> operator !=(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, "<>", right);

    public static SqlExpression<bool> operator <(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, "<", right);

    public static SqlExpression<bool> operator >(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, ">", right);

    public static SqlExpression<bool> operator <=(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, "<=", right);

    public static SqlExpression<bool> operator >=(SqlExpression<T> left, SqlExpression<T> right) => Operators.Compare(left, ">=", right);

    [Obsolete("C# would join the two strings itself. Write left.Concat(right), which is || in SQL.", error: true)]
    public static SqlExpression<string> operator +(SqlExpression<T> left, string right) => throw new NotSupportedException();

    [Obsolete("C# would join the two strings itself. Write Literal(left).Concat(right), which is || in SQL.", error: true)]
    public static SqlExpression<string> operator +(string left, SqlExpression<T> right) => throw new NotSupportedException();

    public SqlExpression<bool> IsNull() => Operators.Postfix(this, "is null");

    public SqlExpression<bool> IsNotNull() => Operators.Postfix(this, "is not null");

    /// <summary><c>&lt;&gt;</c> that takes two nulls for equal.</summary>
    public SqlExpression<bool> IsDistinctFrom(SqlExpression<T> other) => Operators.Compare(this, "is distinct from", other, Precedence.Is);

    /// <summary><c>=</c> that takes two nulls for equal.</summary>
    public SqlExpression<bool> IsNotDistinctFrom(SqlExpression<T> other) =>
        Operators.Compare(this, "is not distinct from", other, Precedence.Is);

    /// <summary>For a list that is a parameter, write <c>o.Id == Any(Param&lt;Guid[]&gt;("Ids"))</c>.</summary>
    public SqlExpression<bool> In(SqlExpression<T> value, params SqlExpression<T>[] values) => InList("in", [value, .. values]);

    public SqlExpression<bool> In(Query<T> query) => InQuery("in", query);

    public SqlExpression<bool> NotIn(SqlExpression<T> value, params SqlExpression<T>[] values) => InList("not in", [value, .. values]);

    /// <summary>Never true when the query returns a null. <c>!Exists(…)</c> does not have that trap.</summary>
    public SqlExpression<bool> NotIn(Query<T> query) => InQuery("not in", query);

    public SqlExpression<bool> Between(SqlExpression<T> lowest, SqlExpression<T> highest) => InRange("between", lowest, highest);

    public SqlExpression<bool> NotBetween(SqlExpression<T> lowest, SqlExpression<T> highest) => InRange("not between", lowest, highest);

    /// <summary><c>expression::type</c>, with the PostgreSQL type of <typeparamref name="TResult"/>.</summary>
    public SqlExpression<TResult> Cast<TResult>() => CastTo<TResult>(PostgresTypes.NameOf(typeof(TResult)));

    /// <summary><c>expression::type</c>, for example <c>Cast&lt;decimal&gt;("numeric(10, 2)")</c>.</summary>
    public SqlExpression<TResult> Cast<TResult>(string type) => CastTo<TResult>(PostgresTypes.Checked(type));

    public SortKey Asc() => new($"{Text} asc");

    public SortKey Desc() => new($"{Text} desc");

    public override bool Equals(object? other) => ReferenceEquals(this, other);

    public override int GetHashCode() => base.GetHashCode();

    private SqlExpression<TResult> CastTo<TResult>(string type) => new($"{AtLeast(Precedence.Cast)}::{type}", Precedence.Cast);

    private SqlExpression<bool> InList(string keyword, SqlExpression<T>[] values)
    {
        Operators.RefuseNull(values);
        return new($"{Above(Precedence.Pattern)} {keyword} ({string.Join(", ", values.Select(value => value.Untyped.Text))})", Precedence.Pattern);
    }

    private SqlExpression<bool> InQuery(string keyword, Query<T> query) =>
        new($"{Above(Precedence.Pattern)} {keyword} {query.InParentheses}", Precedence.Pattern);

    private SqlExpression<bool> InRange(string keyword, SqlExpression<T> lowest, SqlExpression<T> highest)
    {
        Operators.RefuseNull(lowest, highest);
        return new(
            $"{Above(Precedence.Pattern)} {keyword} {lowest.Untyped.Above(Precedence.Pattern)} and {highest.Untyped.Above(Precedence.Pattern)}",
            Precedence.Pattern);
    }
}
