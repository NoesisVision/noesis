namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary><c>jsonb_build_object('id', o.id)</c>, written <c>JsonbBuildObject(("id", o.Id))</c>.</summary>
    public static SqlExpression<Jsonb> JsonbBuildObject(params (string Key, SqlExpression Value)[] members) => new(
        $"jsonb_build_object({string.Join(", ", members.Select(member => $"{Literals.Quoted(member.Key)}, {member.Value.Text}"))})");

    public static SqlExpression<Jsonb> JsonbBuildArray(params SqlExpression[] elements) => Call<Jsonb>("jsonb_build_array", elements);

    public static SqlExpression<Jsonb> ToJsonb(SqlExpression value) => Call<Jsonb>("to_jsonb", value.WithKnownType);

    /// <summary>Replaces the value at the path, or adds it.</summary>
    public static SqlExpression<Jsonb> JsonbSet(SqlExpression<Jsonb> json, SqlExpression<string[]> path, SqlExpression<Jsonb> value) =>
        Call<Jsonb>("jsonb_set", json, path, value);

    /// <summary>Removes every member whose value is null.</summary>
    public static SqlExpression<Jsonb> JsonbStripNulls(SqlExpression<Jsonb> json) => Call<Jsonb>("jsonb_strip_nulls", json);

    public static SqlExpression<string> JsonbTypeof(SqlExpression<Jsonb> json) => Call<string>("jsonb_typeof", json);

    public static SqlExpression<int> JsonbArrayLength(SqlExpression<Jsonb> json) => Call<int>("jsonb_array_length", json);

    /// <summary>The first value that the JSON path finds.</summary>
    public static SqlExpression<Jsonb> JsonbPathQueryFirst(SqlExpression<Jsonb> json, SqlExpression<string> path) =>
        Call<Jsonb>("jsonb_path_query_first", json, path.Cast<string>("jsonpath"));
}
