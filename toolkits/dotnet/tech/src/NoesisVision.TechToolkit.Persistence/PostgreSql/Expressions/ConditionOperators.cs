using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>and</c>, <c>or</c> and <c>not</c>. They bind as in SQL: <c>&amp;&amp;</c> before <c>||</c>.</summary>
[TechnicalService]
public static class ConditionOperators
{
    extension(SqlExpression<bool> condition)
    {
        public static SqlExpression<bool> operator &(SqlExpression<bool> left, SqlExpression<bool> right) =>
            Operators.Binary<bool>(left, "and", right, Precedence.And);

        public static SqlExpression<bool> operator |(SqlExpression<bool> left, SqlExpression<bool> right) =>
            Operators.Binary<bool>(left, "or", right, Precedence.Or);

        public static SqlExpression<bool> operator !(SqlExpression<bool> operand) =>
            new($"not {operand.AtLeast(Precedence.Not)}", Precedence.Not);

        /// <summary>
        /// Only makes <c>||</c> compile. The database knows the value, C# does not, so <c>if</c> and <c>?:</c> with a condition
        /// of SQL are a compiler error, <c>SQL103</c>.
        /// </summary>
        public static bool operator true(SqlExpression<bool> _) => false;

        /// <summary>Only makes <c>&amp;&amp;</c> compile. The database knows the value, C# does not.</summary>
        public static bool operator false(SqlExpression<bool> _) => false;

        public SqlExpression<bool> IsTrue() => Operators.Postfix(condition, "is true");

        public SqlExpression<bool> IsNotTrue() => Operators.Postfix(condition, "is not true");

        public SqlExpression<bool> IsFalse() => Operators.Postfix(condition, "is false");

        public SqlExpression<bool> IsNotFalse() => Operators.Postfix(condition, "is not false");
    }
}
