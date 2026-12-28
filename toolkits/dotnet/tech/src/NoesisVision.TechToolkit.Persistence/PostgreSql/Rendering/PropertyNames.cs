using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class PropertyNames
{
    public static string Of(LambdaExpression property) =>
        property.Body is MemberExpression { Expression: ParameterExpression } member
            ? member.Member.Name
            : throw new DesignError($"Name one property, as in row => row.Id, not {property}.");
}
