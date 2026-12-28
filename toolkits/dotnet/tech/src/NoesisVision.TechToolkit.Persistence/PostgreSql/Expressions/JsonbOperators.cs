using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
public static class JsonbOperators
{
    extension(SqlExpression<Jsonb> json)
    {
        /// <summary><c>json -> 'key'</c></summary>
        public SqlExpression<Jsonb> Get(SqlExpression<string> key) => Operators.Binary<Jsonb>(json, "->", key);

        /// <summary><c>json -> 0</c>, an element of an array counted from 0.</summary>
        public SqlExpression<Jsonb> Get(SqlExpression<int> index) => Operators.Binary<Jsonb>(json, "->", index);

        /// <summary><c>json ->> 'key'</c></summary>
        public SqlExpression<string> GetText(SqlExpression<string> key) => Operators.Binary<string>(json, "->>", key);

        /// <summary><c>json ->> 0</c>, an element of an array counted from 0.</summary>
        public SqlExpression<string> GetText(SqlExpression<int> index) => Operators.Binary<string>(json, "->>", index);

        /// <summary><c>json #> array['address', 'city']</c></summary>
        public SqlExpression<Jsonb> GetPath(SqlExpression<string[]> path) => Operators.Binary<Jsonb>(json, "#>", path);

        /// <summary><c>json #>> array['address', 'city']</c></summary>
        public SqlExpression<string> GetPathText(SqlExpression<string[]> path) => Operators.Binary<string>(json, "#>>", path);

        /// <summary><c>json @> other</c></summary>
        public SqlExpression<bool> Contains(SqlExpression<Jsonb> other) => Operators.Binary<bool>(json, "@>", other);

        /// <summary><c>json &lt;@ other</c></summary>
        public SqlExpression<bool> IsContainedBy(SqlExpression<Jsonb> other) => Operators.Binary<bool>(json, "<@", other);

        /// <summary><c>json ? 'key'</c></summary>
        public SqlExpression<bool> HasKey(SqlExpression<string> key) => Operators.Binary<bool>(json, "?", key);

        /// <summary><c>json ?| array['a', 'b']</c></summary>
        public SqlExpression<bool> HasAnyKey(SqlExpression<string[]> keys) => Operators.Binary<bool>(json, "?|", keys);

        /// <summary><c>json ?&amp; array['a', 'b']</c></summary>
        public SqlExpression<bool> HasAllKeys(SqlExpression<string[]> keys) => Operators.Binary<bool>(json, "?&", keys);

        /// <summary><c>json || other</c></summary>
        public SqlExpression<Jsonb> Concat(SqlExpression<Jsonb> other) => Operators.Binary<Jsonb>(json, "||", other);

        /// <summary><c>json - 'key'</c></summary>
        public SqlExpression<Jsonb> Without(SqlExpression<string> key) =>
            Operators.Binary<Jsonb>(json, "-", key.Cast<string>(), Precedence.Additive);

        /// <summary><c>json #- array['address', 'city']</c></summary>
        public SqlExpression<Jsonb> WithoutPath(SqlExpression<string[]> path) => Operators.Binary<Jsonb>(json, "#-", path);

        /// <summary><c>json @? path</c>: the JSON path finds something.</summary>
        public SqlExpression<bool> PathExists(SqlExpression<string> path) =>
            Operators.Binary<bool>(json, "@?", path.Cast<string>("jsonpath"));

        /// <summary><c>json @@ path</c>: the condition of the JSON path is true.</summary>
        public SqlExpression<bool> PathMatches(SqlExpression<string> path) =>
            Operators.Binary<bool>(json, "@@", path.Cast<string>("jsonpath"));
    }
}
