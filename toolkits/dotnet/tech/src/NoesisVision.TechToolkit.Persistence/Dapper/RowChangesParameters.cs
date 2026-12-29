using System.Reflection;
using Dapper;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

/// <summary>Passes many rows to one SQL statement, as one array per column.</summary>
[TechnicalService]
public static class RowChangesParameters
{
    extension(DynamicParameters parameters)
    {
        /// <summary>
        /// Does the same as <c>WithColumns</c> for each kind of change: <c>@AddedLinesNumber</c>,
        /// <c>@ChangedLinesNumber</c>, <c>@RemovedLinesNumber</c> and so on.
        /// </summary>
        public DynamicParameters WithChanges<TRow>(string prefix, CollectionChanges<TRow> changes)
            where TRow : class
        {
            parameters.WithColumns($"Added{prefix}", changes.Added);
            parameters.WithColumns($"Changed{prefix}", changes.Changed);
            parameters.WithColumns($"Removed{prefix}", changes.Removed);

            return parameters;
        }

        /// <summary>
        /// Adds one array per property that has a setter; a computed property is not a column.
        /// <c>LineRow(int Number, string Sku)</c> with the prefix <c>Lines</c> gives <c>@LinesNumber</c> and
        /// <c>@LinesSku</c>. In SQL, <c>unnest(@LinesNumber, @LinesSku) as line (number, sku)</c> turns them back into rows.
        /// </summary>
        public DynamicParameters WithColumns<TRow>(string prefix, IReadOnlyList<TRow> rows)
            where TRow : class
        {
            foreach (var column in Columns<TRow>.All)
                parameters.Add(prefix + column.Name, column.ArrayOf(rows));

            return parameters;
        }
    }

    [TechnicalService]
    private static class Columns<TRow>
    {
        public static readonly Column<TRow>[] All =
        [
            .. typeof(TRow)
                .GetProperties(BindingFlags.Public | BindingFlags.Instance)
                .Where(property => property is { GetMethod: not null, SetMethod: not null } && property.GetIndexParameters().Length == 0)
                .Select(property => (Column<TRow>)typeof(Column<,>)
                    .MakeGenericType(typeof(TRow), property.PropertyType)
                    .GetConstructor([typeof(PropertyInfo)])!
                    .Invoke([property]))
        ];
    }

    [TechnicalService]
    private abstract class Column<TRow>(string name)
    {
        public string Name { get; } = name;

        public abstract Array ArrayOf(IReadOnlyList<TRow> rows);
    }

    [TechnicalService]
    private sealed class Column<TRow, TValue>(PropertyInfo property) : Column<TRow>(property.Name)
    {
        private readonly Func<TRow, TValue> _valueOf = property.GetMethod!.CreateDelegate<Func<TRow, TValue>>();

        public override Array ArrayOf(IReadOnlyList<TRow> rows)
        {
            var values = new TValue[rows.Count];
            for (var index = 0; index < values.Length; index++)
                values[index] = _valueOf(rows[index]);

            return values;
        }
    }
}
