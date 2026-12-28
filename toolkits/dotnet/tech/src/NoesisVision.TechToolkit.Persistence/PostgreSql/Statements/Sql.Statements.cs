using System.Runtime.CompilerServices;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary>Selects columns with names: <c>Select(new { o.Id, Total = Sum(i.Price) })</c>.</summary>
    [OverloadResolutionPriority(-1)]
    public static AfterSelect<Named<TColumns>> Select<TColumns>(TColumns columns) where TColumns : class => Start.Select(columns);

    [OverloadResolutionPriority(-1)]
    public static AfterSelect<Named<TColumns>> Select<TColumns>(DistinctClause distinct, TColumns columns) where TColumns : class =>
        Start.Select(distinct, columns);

    /// <summary><c>select 1</c></summary>
    public static AfterSelect<int> Select(int value) => Start.Select(value);

    /// <summary><c>select 'text'</c></summary>
    public static AfterSelect<string> Select(string value) => Start.Select(value);

    [Obsolete("To select every column of a table, write Select(o.All).", error: true)]
    public static AfterSelect<AnyRow> Select(TableReference table) => throw new NotSupportedException();

    /// <summary>Selects <c>o.*</c>, or more than 16 columns.</summary>
    public static AfterSelect<AnyRow> Select(Selectable column, params Selectable[] columns) => Start.Select(column, columns);

    public static AfterSelect<AnyRow> Select(DistinctClause distinct, Selectable column, params Selectable[] columns) =>
        Start.Select(distinct, column, columns);

    /// <summary>Inserts columns with names: <c>InsertInto(items, items.Row)</c>, for a table made by <see cref="TableAttribute"/>.</summary>
    [OverloadResolutionPriority(-1)]
    public static InsertTarget<Named<TColumns>> InsertInto<TColumns>(TargetTable table, TColumns columns) where TColumns : class =>
        Start.InsertInto(table, columns);

    /// <summary>Inserts more than 16 columns.</summary>
    public static WideInsertTarget InsertInto(TargetTable table, params Column[] columns) => Start.InsertInto(table, columns);

    public static InsertWithoutColumns InsertInto(TargetTable table) => Start.InsertInto(table);

    public static UpdateTarget Update(TargetTable table) => Start.Update(table);

    public static AfterDelete DeleteFrom(TargetTable table) => Start.DeleteFrom(table);

    public static MergeTarget MergeInto(TargetTable table) => Start.MergeInto(table);

    public static WithClause With(CommonTable table, params CommonTable[] tables) => new("with", tables.Prepend(table));

    public static WithClause WithRecursive(RecursiveCommonTable table, params RecursiveCommonTable[] tables) =>
        new("with recursive", tables.Prepend(table));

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
}
