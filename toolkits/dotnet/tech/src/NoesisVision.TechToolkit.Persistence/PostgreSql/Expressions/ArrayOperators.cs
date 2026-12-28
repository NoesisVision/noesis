using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class ArrayOperators
{
    extension<T>(SqlExpression<T[]> array)
    {
        /// <summary><c>array @> other</c>: has every element of the other one.</summary>
        public SqlExpression<bool> Contains(SqlExpression<T[]> other) => Operators.Binary<bool>(array, "@>", other);

        /// <summary><c>array &lt;@ other</c></summary>
        public SqlExpression<bool> IsContainedBy(SqlExpression<T[]> other) => Operators.Binary<bool>(array, "<@", other);

        /// <summary><c>array &amp;&amp; other</c>: they have an element in common.</summary>
        public SqlExpression<bool> Overlaps(SqlExpression<T[]> other) => Operators.Binary<bool>(array, "&&", other);

        /// <summary><c>array || other</c></summary>
        public SqlExpression<T[]> Concat(SqlExpression<T[]> other) => Operators.Binary<T[]>(array, "||", other);

        /// <summary><c>array[index]</c>, counted from 1.</summary>
        public SqlExpression<T> At(SqlExpression<int> index) => new($"({array.Text})[{index.Text}]");
    }
}
