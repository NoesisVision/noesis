using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What only a query with named columns can do.</summary>
[TechnicalService]
public static class NamedColumnsQueries
{
    extension<TColumns>(Query<Named<TColumns>> query)
    {
        /// <summary><c>(select …) as t</c>, to read in <c>from</c>. Its columns are <c>t.Columns</c>.</summary>
        public DerivedTable<TColumns> As(string alias)
        {
            var name = Identifiers.Exact(alias);
            return new($"{query.InParentheses} as {name}", name);
        }

        public AfterSetOperation<Named<TColumns>> Union<TOther>(Query<Named<TOther>> other) => query.CombineChecked("union", other);

        public AfterSetOperation<Named<TColumns>> UnionAll<TOther>(Query<Named<TOther>> other) => query.CombineChecked("union all", other);

        public AfterSetOperation<Named<TColumns>> Intersect<TOther>(Query<Named<TOther>> other) => query.CombineChecked("intersect", other);

        public AfterSetOperation<Named<TColumns>> IntersectAll<TOther>(Query<Named<TOther>> other) =>
            query.CombineChecked("intersect all", other);

        public AfterSetOperation<Named<TColumns>> Except<TOther>(Query<Named<TOther>> other) => query.CombineChecked("except", other);

        public AfterSetOperation<Named<TColumns>> ExceptAll<TOther>(Query<Named<TOther>> other) => query.CombineChecked("except all", other);

        private AfterSetOperation<Named<TColumns>> CombineChecked<TOther>(string operation, Query<Named<TOther>> other)
        {
            Shapes.RequireSameColumns<TColumns, TOther>();
            return query.Combine(operation, other);
        }
    }

    extension<TColumns>(AfterWindow<Named<TColumns>> query)
    {
        /// <summary>Sorts by columns of the result: <c>OrderBy(row => row.Total.Desc())</c>.</summary>
        public AfterSortedRows<Named<TColumns>> OrderBy(Func<TColumns, Ordering> key, params Func<TColumns, Ordering>[] keys) =>
            new($"{query.Text}\norder by {KeysOf(key, keys)}");
    }

    extension<TColumns>(AfterSetOperation<Named<TColumns>> query)
    {
        /// <summary>Sorts by columns of the result: <c>OrderBy(row => row.Total.Desc())</c>.</summary>
        public AfterSortedRows<Named<TColumns>> OrderBy(Func<TColumns, Ordering> key, params Func<TColumns, Ordering>[] keys) =>
            query.Sorted(KeysOf(key, keys));
    }

    private static string KeysOf<TColumns>(Func<TColumns, Ordering> key, Func<TColumns, Ordering>[] keys)
    {
        var columns = Shapes.ColumnsOf<TColumns>(null);
        var names = Shapes.ExpressionsOf(columns).Select(column => column.Text).ToList();

        return Lists.Of(keys.Prepend(key).Select(each =>
        {
            var sorted = each(columns);
            return names.Exists(name => IsAlone(name, sorted.Text)) || !ReadsTheResult(each)
                ? sorted
                : throw new DesignError(
                    $"In {sorted.Text}, PostgreSQL would read the columns of the tables, not those of the result. Sort by a column of the result alone.");
        }));
    }

    private static bool IsAlone(string name, string sorted) =>
        sorted == name
        || sorted.StartsWith($"{name} asc", StringComparison.Ordinal)
        || sorted.StartsWith($"{name} desc", StringComparison.Ordinal);

    /// <summary>Builds the key with columns of a name that nothing else has, and looks for that name.</summary>
    private static bool ReadsTheResult<TColumns>(Func<TColumns, Ordering> key) =>
        key(Shapes.ColumnsOf<TColumns>("column_of_result")).Text.Contains("column_of_result.", StringComparison.Ordinal);
}
