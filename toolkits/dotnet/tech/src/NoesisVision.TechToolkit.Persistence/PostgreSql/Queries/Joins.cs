using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class Joins
{
    extension<TNext>(Joinable<TNext> tables)
    {
        public JoinCondition<TNext> Join(TableReference table) => new(tables, $"\njoin {table.Text}");

        public JoinCondition<TNext> LeftJoin(TableReference table) => new(tables, $"\nleft join {table.Text}");

        public JoinCondition<TNext> RightJoin(TableReference table) => new(tables, $"\nright join {table.Text}");

        public JoinCondition<TNext> FullJoin(TableReference table) => new(tables, $"\nfull join {table.Text}");

        public TNext CrossJoin(TableReference table) => tables.Append($"\ncross join {table.Text}");
    }
}
