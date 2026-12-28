using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class Assignments
{
    extension<TNext>(TakesAssignments<TNext> target)
    {
        /// <summary><c>set column = value</c>. Call it once for each column.</summary>
        public TNext Set<T>(Column<T> column, Assigned<T> value) => target.Assign($"{column.Name} = {value.Text}");

        /// <summary><c>set (a, b) = (select …)</c></summary>
        public TNext Set<T1, T2>((Column<T1>, Column<T2>) columns, Query<(T1, T2)> query) =>
            target.Assign($"({columns.Item1.Name}, {columns.Item2.Name}) = {query.InParentheses}");

        /// <summary><c>set (a, b, c) = (select …)</c></summary>
        public TNext Set<T1, T2, T3>((Column<T1>, Column<T2>, Column<T3>) columns, Query<(T1, T2, T3)> query) =>
            target.Assign($"({columns.Item1.Name}, {columns.Item2.Name}, {columns.Item3.Name}) = {query.InParentheses}");
    }
}
