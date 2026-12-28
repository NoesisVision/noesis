using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[ValueObject]
internal enum Precedence
{
    Or,
    And,
    Not,
    Is,
    Comparison,
    Pattern,
    Other,
    Additive,
    Multiplicative,
    AtTimeZone,
    Unary,
    Cast,
    Primary,
}
