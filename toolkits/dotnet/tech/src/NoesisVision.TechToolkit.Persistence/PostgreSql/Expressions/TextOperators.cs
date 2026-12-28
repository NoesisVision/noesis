using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class TextOperators
{
    extension(SqlExpression<string> text)
    {
        /// <summary><c>left || right</c>, which is null when one of them is. The function <c>Concat</c> skips nulls.</summary>
        public SqlExpression<string> Concat(SqlExpression<string> other) => Operators.Binary<string>(text, "||", other);

        public SqlExpression<bool> Like(SqlExpression<string> pattern) => Operators.Match(text, "like", pattern);

        /// <summary><c>like pattern escape '!'</c>, to look for a <c>%</c> or a <c>_</c>.</summary>
        public SqlExpression<bool> Like(SqlExpression<string> pattern, char escape) => text.Escaping("like", pattern, escape);

        public SqlExpression<bool> NotLike(SqlExpression<string> pattern) => Operators.Match(text, "not like", pattern);

        /// <summary><c>like</c> that ignores case.</summary>
        public SqlExpression<bool> ILike(SqlExpression<string> pattern) => Operators.Match(text, "ilike", pattern);

        /// <summary><c>ilike pattern escape '!'</c>, to look for a <c>%</c> or a <c>_</c>.</summary>
        public SqlExpression<bool> ILike(SqlExpression<string> pattern, char escape) => text.Escaping("ilike", pattern, escape);

        public SqlExpression<bool> NotILike(SqlExpression<string> pattern) => Operators.Match(text, "not ilike", pattern);

        public SqlExpression<bool> SimilarTo(SqlExpression<string> pattern) => Operators.Match(text, "similar to", pattern);

        /// <summary><c>text ~ regex</c></summary>
        public SqlExpression<bool> MatchesRegex(SqlExpression<string> regex) => Operators.Binary<bool>(text, "~", regex);

        /// <summary><c>text ~* regex</c></summary>
        public SqlExpression<bool> MatchesRegexIgnoringCase(SqlExpression<string> regex) => Operators.Binary<bool>(text, "~*", regex);

        /// <summary><c>collate "name"</c></summary>
        public SqlExpression<string> Collate(string collation) =>
            new($"{text.Above(Precedence.Unary)} collate {Identifiers.Exact(collation)}", Precedence.Unary);

        private SqlExpression<bool> Escaping(string keyword, SqlExpression<string> pattern, char escape) => new(
            $"{Operators.Match(text, keyword, pattern).Text} escape {Literals.Quoted(escape.ToString())}",
            Precedence.Pattern);
    }
}
