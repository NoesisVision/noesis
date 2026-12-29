using System.Runtime.CompilerServices;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary>Selects columns with names: <c>Select(new { o.Id, Total = Sum(i.Price) })</c>.</summary>
    [OverloadResolutionPriority(-1)]
    public static AfterSelect<Named<TColumns>> Select<TColumns>(TColumns columns) where TColumns : class =>
        new($"select {Shapes.SelectListOf(columns)}");

    [OverloadResolutionPriority(-1)]
    public static AfterSelect<Named<TColumns>> Select<TColumns>(DistinctClause distinct, TColumns columns) where TColumns : class =>
        new($"select {distinct.Text} {Shapes.SelectListOf(columns)}");

    /// <summary><c>select 1</c></summary>
    [ConstantsOnly]
    public static AfterSelect<int> Select(int value) => Select(Literals.Of(value));

    /// <summary><c>select 'text'</c></summary>
    [ConstantsOnly]
    public static AfterSelect<string> Select(string value) => Select(Literals.Of(value));

    [Obsolete("To select every column of a table, write Select(o.All).", error: true)]
    public static AfterSelect<AnyRow> Select(TableReference table) => throw new NotSupportedException();

    /// <summary>Selects <c>o.*</c>, or more than 16 columns.</summary>
    public static AfterSelect<AnyRow> Select(Selectable column, params Selectable[] columns) => SelectRow<AnyRow>([column, .. columns]);

    public static AfterSelect<AnyRow> Select(DistinctClause distinct, Selectable column, params Selectable[] columns) =>
        SelectRow<AnyRow>(distinct, [column, .. columns]);

    /// <summary>Inserts columns with names: <c>InsertInto(items, items.Row)</c>.</summary>
    [OverloadResolutionPriority(-1)]
    public static InsertTarget<Named<TColumns>> InsertInto<TColumns>(TargetTable table, TColumns columns) where TColumns : class =>
        new(InsertText(table, Shapes.TableColumnsOf(columns)));

    /// <summary>Inserts more than 16 columns.</summary>
    public static WideInsertTarget InsertInto(TargetTable table, params Column[] columns) => new(InsertText(table, columns), columns);

    public static InsertWithoutColumns InsertInto(TargetTable table) => new($"insert into {table.Text}");

    public static UpdateTarget Update(TargetTable table) => new($"update {table.Text}");

    public static AfterDelete DeleteFrom(TargetTable table) => new($"delete from {table.Text}");

    public static MergeTarget MergeInto(TargetTable table) => new($"merge into {table.Text}");

    /// <summary>
    /// A query that reads the queries of <c>with</c>, in all its parts: <c>With([recent], Select(recent.All).From(recent))</c>.
    /// </summary>
    public static Query<TRow> With<TRow>(IEnumerable<CommonTable> tables, Query<TRow> query) => new(WithText("with", tables, query));

    /// <summary>A change with <c>returning</c> that reads the queries of <c>with</c>.</summary>
    public static Statement<TRow> With<TRow>(IEnumerable<CommonTable> tables, Statement<TRow> change) => new(WithText("with", tables, change));

    /// <summary>A change that reads the queries of <c>with</c>.</summary>
    public static Statement With(IEnumerable<CommonTable> tables, DataChange change) => new(WithText("with", tables, change));

    public static Query<TRow> WithRecursive<TRow>(IEnumerable<RecursiveCommonTable> tables, Query<TRow> query) =>
        new(WithText("with recursive", tables, query));

    public static Statement<TRow> WithRecursive<TRow>(IEnumerable<RecursiveCommonTable> tables, Statement<TRow> change) =>
        new(WithText("with recursive", tables, change));

    public static Statement WithRecursive(IEnumerable<RecursiveCommonTable> tables, DataChange change) =>
        new(WithText("with recursive", tables, change));

    /// <summary>A query of <c>with</c> that others read: <c>Cte("recent", Select(new { o.Id }).From(o))</c>.</summary>
    public static Cte<TColumns> Cte<TColumns>(string name, Statement<Named<TColumns>> statement) =>
        new(Identifiers.Exact(name), statement.Text);

    /// <summary>A change in <c>with</c> that returns no rows to read.</summary>
    public static CommonTable Cte(string name, DataChange change) => new UnreadableCte(Identifiers.Exact(name), change.Text);

    /// <summary>The value of the row that <c>on conflict</c> refused: <c>excluded.name</c>.</summary>
    public static Column<T> Excluded<T>(Column<T> column) => column.Of("excluded");

    /// <summary>In <c>returning</c>, the value before the change: <c>old.name</c>. From PostgreSQL 18 on.</summary>
    public static Column<T> Old<T>(Column<T> column) => column.Of("old");

    /// <summary>In <c>returning</c>, the value after the change: <c>new.name</c>. From PostgreSQL 18 on.</summary>
    public static Column<T> New<T>(Column<T> column) => column.Of("new");

    /// <summary>In <c>returning</c> of a <c>merge</c>: <c>INSERT</c>, <c>UPDATE</c> or <c>DELETE</c>.</summary>
    public static SqlExpression<string> MergeAction() => Call<string>("merge_action");

    /// <summary>Lets a query in <c>from</c> read the tables before it.</summary>
    public static TableReference Lateral(TableReference table) => new LateralTable(table);

    /// <summary>A column of the result by its number, from 1, to sort by.</summary>
    public static Position Position(int column) => new(column);

    public static GroupingElement Rollup(GroupingElement element, params GroupingElement[] elements) =>
        new GroupingSet($"rollup ({Lists.Of(element, elements)})");

    public static GroupingElement Cube(GroupingElement element, params GroupingElement[] elements) =>
        new GroupingSet($"cube ({Lists.Of(element, elements)})");

    /// <summary><c>GroupingSets(Row(o.Year, o.Month), o.Year, EmptyGroup)</c></summary>
    public static GroupingElement GroupingSets(GroupingElement set, params GroupingElement[] sets) =>
        new GroupingSet($"grouping sets ({Lists.Of(set, sets)})");

    /// <summary>The set <c>()</c> of <c>grouping sets</c>: one group of all rows.</summary>
    public static GroupingElement EmptyGroup { get; } = new GroupingSet("()");

    /// <summary>1 when <c>rollup</c>, <c>cube</c> or <c>grouping sets</c> has left the expression out of this group, else 0.</summary>
    public static SqlExpression<int> Grouping(SqlExpression expression) => Call<int>("grouping", expression);

    private static string WithText(string keyword, IEnumerable<RecursiveCommonTable> tables, Statement statement)
    {
        var declarations = string.Join(",\n", tables.Select(table => table.Declaration));

        return declarations.Length > 0
            ? $"{keyword} {declarations}\n{statement.Text}"
            : throw new DesignError("A with needs at least one query.");
    }

    private static AfterSelect<TRow> SelectRow<TRow>(params Selectable[] columns) => new($"select {Lists.Of(columns)}");

    private static AfterSelect<TRow> SelectRow<TRow>(DistinctClause distinct, params Selectable[] columns) =>
        new($"select {distinct.Text} {Lists.Of(columns)}");

    private static InsertTarget<TRow> InsertRow<TRow>(TargetTable table, params Column[] columns) => new(InsertText(table, columns));

    private static string InsertText(TargetTable table, IEnumerable<Column> columns) =>
        $"insert into {table.Text} ({string.Join(", ", columns.Select(column => column.Name))})";
}
