namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary><c>(values (1, 'a'), (2, 'b'))</c>, written <c>Values(Row(1, "a"), Row(2, "b"))</c>.</summary>
    public static RowSource<TRow> Values<TRow>(SqlRow<TRow> row, params SqlRow<TRow>[] rows) => new($"(values {Lists.Of(row, rows)})");

    public static RowSource<int> GenerateSeries(SqlExpression<int> first, SqlExpression<int> last) =>
        Rows<int>("generate_series", first, last);

    public static RowSource<int> GenerateSeries(SqlExpression<int> first, SqlExpression<int> last, SqlExpression<int> step) =>
        Rows<int>("generate_series", first, last, step);

    public static RowSource<DateTime> GenerateSeries(
        SqlExpression<DateTime> first, SqlExpression<DateTime> last, SqlExpression<TimeSpan> step) =>
        Rows<DateTime>("generate_series", first, last, step);

    public static RowSource<string> StringToTable(SqlExpression<string> text, SqlExpression<string> separator) =>
        Rows<string>("string_to_table", text, separator);

    /// <summary>The groups of every match, with the flag <c>g</c>.</summary>
    public static RowSource<string[]> RegexpMatches(
        SqlExpression<string> text, SqlExpression<string> regex, SqlExpression<string> flags) =>
        Rows<string[]>("regexp_matches", text, regex, flags);

    public static RowSource<Jsonb> JsonbArrayElements(SqlExpression<Jsonb> json) => Rows<Jsonb>("jsonb_array_elements", json);

    public static RowSource<string> JsonbArrayElementsText(SqlExpression<Jsonb> json) => Rows<string>("jsonb_array_elements_text", json);

    public static RowSource<string> JsonbObjectKeys(SqlExpression<Jsonb> json) => Rows<string>("jsonb_object_keys", json);

    public static RowSource<(string, Jsonb)> JsonbEach(SqlExpression<Jsonb> json) => Rows<(string, Jsonb)>("jsonb_each", json);

    public static RowSource<(string, string)> JsonbEachText(SqlExpression<Jsonb> json) => Rows<(string, string)>("jsonb_each_text", json);

    /// <summary>
    /// The objects of a JSON array as rows: <c>JsonbToRecordset&lt;(int, string)&gt;(json).As("line", (Id, Sku) => new { Id, Sku })</c>.
    /// The names of the columns are those of the members, in lower case.
    /// </summary>
    public static RowSource<TRow> JsonbToRecordset<TRow>(SqlExpression<Jsonb> json) =>
        new(Call<Jsonb>("jsonb_to_recordset", json).Text, needsTypes: true);

    private static RowSource<TRow> Rows<TRow>(string function, params SqlExpression[] arguments) => new(Call<TRow>(function, arguments).Text);
}
