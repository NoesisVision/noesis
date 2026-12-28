namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary>Joins the texts and skips nulls. <c>left.Concat(right)</c> is <c>||</c>, which does not.</summary>
    public static SqlExpression<string> Concat(SqlExpression<string> text, params SqlExpression<string>[] others) =>
        Call<string>("concat", [text, .. others]);

    /// <summary>Joins the texts with a separator and skips nulls.</summary>
    public static SqlExpression<string> ConcatWs(
        SqlExpression<string> separator, SqlExpression<string> text, params SqlExpression<string>[] others) =>
        Call<string>("concat_ws", [separator, text, .. others]);

    public static SqlExpression<string> Lower(SqlExpression<string> text) => Call<string>("lower", text);

    public static SqlExpression<string> Upper(SqlExpression<string> text) => Call<string>("upper", text);

    public static SqlExpression<string> InitCap(SqlExpression<string> text) => Call<string>("initcap", text);

    public static SqlExpression<int> Length(SqlExpression<string> text) => Call<int>("length", text);

    /// <summary>Removes spaces from both ends.</summary>
    public static SqlExpression<string> Trim(SqlExpression<string> text) => Call<string>("btrim", text);

    /// <summary>Removes any of the <paramref name="characters"/> from both ends.</summary>
    public static SqlExpression<string> Trim(SqlExpression<string> text, SqlExpression<string> characters) =>
        Call<string>("btrim", text, characters);

    public static SqlExpression<string> LTrim(SqlExpression<string> text) => Call<string>("ltrim", text);

    public static SqlExpression<string> LTrim(SqlExpression<string> text, SqlExpression<string> characters) =>
        Call<string>("ltrim", text, characters);

    public static SqlExpression<string> RTrim(SqlExpression<string> text) => Call<string>("rtrim", text);

    public static SqlExpression<string> RTrim(SqlExpression<string> text, SqlExpression<string> characters) =>
        Call<string>("rtrim", text, characters);

    /// <summary>The text from a position, counted from 1.</summary>
    public static SqlExpression<string> Substring(SqlExpression<string> text, SqlExpression<int> from) =>
        Call<string>("substring", text, from);

    /// <summary>The text from a position, counted from 1, of at most this length.</summary>
    public static SqlExpression<string> Substring(SqlExpression<string> text, SqlExpression<int> from, SqlExpression<int> length) =>
        Call<string>("substring", text, from, length);

    public static SqlExpression<string> Left(SqlExpression<string> text, SqlExpression<int> length) => Call<string>("left", text, length);

    public static SqlExpression<string> Right(SqlExpression<string> text, SqlExpression<int> length) => Call<string>("right", text, length);

    public static SqlExpression<string> LPad(SqlExpression<string> text, SqlExpression<int> length, SqlExpression<string> fill) =>
        Call<string>("lpad", text, length, fill);

    public static SqlExpression<string> RPad(SqlExpression<string> text, SqlExpression<int> length, SqlExpression<string> fill) =>
        Call<string>("rpad", text, length, fill);

    public static SqlExpression<string> Replace(SqlExpression<string> text, SqlExpression<string> old, SqlExpression<string> @new) =>
        Call<string>("replace", text, old, @new);

    public static SqlExpression<string> Repeat(SqlExpression<string> text, SqlExpression<int> times) => Call<string>("repeat", text, times);

    public static SqlExpression<string> Reverse(SqlExpression<string> text) => Call<string>("reverse", text);

    /// <summary>Where the part starts, counted from 1, or 0 when the text does not have it.</summary>
    public static SqlExpression<int> StrPos(SqlExpression<string> text, SqlExpression<string> part) => Call<int>("strpos", text, part);

    /// <summary>The field of this number, counted from 1.</summary>
    public static SqlExpression<string> SplitPart(
        SqlExpression<string> text, SqlExpression<string> separator, SqlExpression<int> field) =>
        Call<string>("split_part", text, separator, field);

    public static SqlExpression<bool> StartsWith(SqlExpression<string> text, SqlExpression<string> prefix) =>
        Call<bool>("starts_with", text, prefix);

    /// <summary><c>format('%s has %s', …)</c></summary>
    public static SqlExpression<string> Format(SqlExpression<string> format, params SqlExpression[] values) =>
        Call<string>("format", [format, .. values]);

    public static SqlExpression<string> RegexpReplace(
        SqlExpression<string> text, SqlExpression<string> regex, SqlExpression<string> replacement) =>
        Call<string>("regexp_replace", text, regex, replacement);

    /// <summary>With flags: <c>g</c> replaces every match, <c>i</c> ignores case.</summary>
    public static SqlExpression<string> RegexpReplace(
        SqlExpression<string> text, SqlExpression<string> regex, SqlExpression<string> replacement, SqlExpression<string> flags) =>
        Call<string>("regexp_replace", text, regex, replacement, flags);

    /// <summary>The groups of the first match, or null.</summary>
    public static SqlExpression<string[]> RegexpMatch(SqlExpression<string> text, SqlExpression<string> regex) =>
        Call<string[]>("regexp_match", text, regex);

    public static SqlExpression<string> Md5(SqlExpression<string> text) => Call<string>("md5", text);
}
