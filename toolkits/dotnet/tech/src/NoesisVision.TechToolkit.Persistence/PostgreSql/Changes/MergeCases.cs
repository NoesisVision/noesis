using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class MergeCases
{
    extension(TakesMergeCases merge)
    {
        public WhenMatched WhenMatched() => new($"{merge.Text}\nwhen matched");

        public WhenMatched WhenMatched(SqlExpression<bool> and) => new($"{merge.Text}\nwhen matched and {Condition(and)}");

        public WhenNotMatched WhenNotMatched() => new($"{merge.Text}\nwhen not matched");

        public WhenNotMatched WhenNotMatched(SqlExpression<bool> and) => new($"{merge.Text}\nwhen not matched and {Condition(and)}");

        public WhenMatched WhenNotMatchedBySource() => new($"{merge.Text}\nwhen not matched by source");

        public WhenMatched WhenNotMatchedBySource(SqlExpression<bool> and) =>
            new($"{merge.Text}\nwhen not matched by source and {Condition(and)}");
    }

    private static string Condition(SqlExpression<bool> and) => and.AtLeast(Precedence.And);
}
