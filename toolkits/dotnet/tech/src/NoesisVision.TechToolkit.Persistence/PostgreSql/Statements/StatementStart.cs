using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The words a statement starts with.</summary>
[TechnicalService]
public abstract partial class StatementStart
{
    private readonly string _with;

    private protected StatementStart(string with) => _with = with;

    /// <summary>Selects columns with names: <c>Select(new { o.Id, Total = Sum(i.Price) })</c>.</summary>
    [OverloadResolutionPriority(-1)]
    public AfterSelect<Named<TColumns>> Select<TColumns>(TColumns columns) where TColumns : class =>
        new($"{_with}select {Shapes.SelectListOf(columns)}");

    [OverloadResolutionPriority(-1)]
    public AfterSelect<Named<TColumns>> Select<TColumns>(DistinctClause distinct, TColumns columns) where TColumns : class =>
        new($"{_with}select {distinct.Text} {Shapes.SelectListOf(columns)}");

    /// <summary><c>select 1</c></summary>
    public AfterSelect<int> Select(int value) => Select(Literals.Of(value));

    /// <summary><c>select 'text'</c></summary>
    public AfterSelect<string> Select(string value) => Select(Literals.Of(value));

    [Obsolete("To select every column of a table, write Select(o.All).", error: true)]
    public AfterSelect<AnyRow> Select(TableReference table) => throw new NotSupportedException();

    /// <summary>Selects <c>o.*</c>, or more than 16 columns.</summary>
    public AfterSelect<AnyRow> Select(Selectable column, params Selectable[] columns) => SelectRow<AnyRow>([column, .. columns]);

    public AfterSelect<AnyRow> Select(DistinctClause distinct, Selectable column, params Selectable[] columns) =>
        SelectRow<AnyRow>(distinct, [column, .. columns]);

    /// <summary>Inserts columns with names: <c>InsertInto(items, items.Row)</c>, for a table made by <see cref="TableAttribute"/>.</summary>
    [OverloadResolutionPriority(-1)]
    public InsertTarget<Named<TColumns>> InsertInto<TColumns>(TargetTable table, TColumns columns) where TColumns : class =>
        new(InsertText(table, Shapes.TableColumnsOf(columns)));

    /// <summary>Inserts more than 16 columns.</summary>
    public WideInsertTarget InsertInto(TargetTable table, params Column[] columns) => new(InsertText(table, columns), columns);

    public InsertWithoutColumns InsertInto(TargetTable table) => new($"{_with}insert into {table.Text}");

    public UpdateTarget Update(TargetTable table) => new($"{_with}update {table.Text}");

    public AfterDelete DeleteFrom(TargetTable table) => new($"{_with}delete from {table.Text}");

    public MergeTarget MergeInto(TargetTable table) => new($"{_with}merge into {table.Text}");

    private AfterSelect<TRow> SelectRow<TRow>(params Selectable[] columns) => new($"{_with}select {Lists.Of(columns)}");

    private AfterSelect<TRow> SelectRow<TRow>(DistinctClause distinct, params Selectable[] columns) =>
        new($"{_with}select {distinct.Text} {Lists.Of(columns)}");

    private InsertTarget<TRow> InsertRow<TRow>(TargetTable table, params Column[] columns) => new(InsertText(table, columns));

    private string InsertText(TargetTable table, IEnumerable<Column> columns) =>
        $"{_with}insert into {table.Text} ({string.Join(", ", columns.Select(column => column.Name))})";
}
