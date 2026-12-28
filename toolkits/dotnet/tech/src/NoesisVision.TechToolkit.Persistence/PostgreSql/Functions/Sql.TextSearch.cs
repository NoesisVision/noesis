namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary>The words of a text in a language, such as <c>english</c> or <c>simple</c>.</summary>
    public static SqlExpression<TextSearchVector> ToTsVector(SqlExpression<string> language, SqlExpression<string> text) =>
        Search<TextSearchVector>("to_tsvector", language, text);

    /// <summary>A query with <c>&amp;</c>, <c>|</c> and <c>!</c>. Text that a user has typed can be refused; see <c>WebSearchToTsQuery</c>.</summary>
    public static SqlExpression<TextSearchQuery> ToTsQuery(SqlExpression<string> language, SqlExpression<string> query) =>
        Search<TextSearchQuery>("to_tsquery", language, query);

    /// <summary>Every word of the text.</summary>
    public static SqlExpression<TextSearchQuery> PlainToTsQuery(SqlExpression<string> language, SqlExpression<string> text) =>
        Search<TextSearchQuery>("plainto_tsquery", language, text);

    /// <summary>The words of the text, one after another.</summary>
    public static SqlExpression<TextSearchQuery> PhraseToTsQuery(SqlExpression<string> language, SqlExpression<string> text) =>
        Search<TextSearchQuery>("phraseto_tsquery", language, text);

    /// <summary>What a user types into a search box. Never refused.</summary>
    public static SqlExpression<TextSearchQuery> WebSearchToTsQuery(SqlExpression<string> language, SqlExpression<string> text) =>
        Search<TextSearchQuery>("websearch_to_tsquery", language, text);

    public static SqlExpression<float> TsRank(SqlExpression<TextSearchVector> document, SqlExpression<TextSearchQuery> query) =>
        Call<float>("ts_rank", document, query);

    /// <summary>A part of the text with the words of the query marked.</summary>
    public static SqlExpression<string> TsHeadline(
        SqlExpression<string> language, SqlExpression<string> text, SqlExpression<TextSearchQuery> query) =>
        Call<string>("ts_headline", language.Cast<string>("regconfig"), text, query);

    private static SqlExpression<T> Search<T>(string function, SqlExpression<string> language, SqlExpression<string> text) =>
        Call<T>(function, language.Cast<string>("regconfig"), text);
}
