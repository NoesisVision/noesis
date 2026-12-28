using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class TextSearchOperators
{
    extension(SqlExpression<TextSearchVector> document)
    {
        /// <summary><c>document @@ query</c></summary>
        public SqlExpression<bool> Matches(SqlExpression<TextSearchQuery> query) => Operators.Binary<bool>(document, "@@", query);
    }
}
