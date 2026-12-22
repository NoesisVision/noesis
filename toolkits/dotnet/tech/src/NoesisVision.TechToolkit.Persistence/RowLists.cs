using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

[TechnicalService]
public static class RowLists
{
    extension<TRow>(IReadOnlyList<TRow> rows)
        where TRow : class
    {
        /// <summary>A copy of the list with the one matching row changed. Throws unless exactly one row matches.</summary>
        public IReadOnlyList<TRow> ReplaceSingle(Func<TRow, bool> matches, Func<TRow, TRow> change)
        {
            var row = rows.Single(matches);

            return [.. rows.Select(other => ReferenceEquals(other, row) ? change(row) : other)];
        }
    }
}
