using System.Data.Common;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ColumnCountTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly Wide w = new Wide().As("w");

    private static readonly Cte<Letters> letters = Cte("letters", Select(new Letters(Literal("a"))));

    private static readonly DerivedTable<Letters> letter = Select(new Letters(Literal("a"))).As("letter");

    private static readonly SqlExpression<int[]> ones = new[] { 1 };

    [Fact]
    public async Task Row_of_1_column() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones)
            .As("unnested", N1 => new { N1 });
        var numbered = Unnest(ones).WithOrdinality()
            .As("numbered", (N1, Number) => new { N1, Number });

        await IsWritten(1, transaction,
            InsertInto(w, w.C1)
                .Values(1)
                .Returning(w.C1));
        await IsWritten(1, transaction,
            With(letters).InsertInto(w, w.C1)
                .Values(1)
                .Returning(w.C1));
        await IsWritten(1, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1)
                .Values(1)
                .Returning(w.C1));
        await IsWritten(1, transaction, Select(w.C1).From(w).Limit(1));
        await IsWritten(1, transaction, Select(Distinct, w.C1).From(w));
        await IsWritten(1, transaction, With(letters).Select(w.C1).From(w).Limit(1));
        await IsWritten(1, transaction, With(letters).Select(Distinct, w.C1).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N1).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
    });

    [Fact]
    public async Task Row_of_2_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones)
            .As("unnested", (N1, N2) => new { N1, N2 });
        var numbered = Unnest(ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, Number) => new { N1, N2, Number });

        await IsWritten(2, transaction,
            InsertInto(w, w.C1, w.C2)
                .Values(1, 2)
                .Returning(w.C1, w.C2));
        await IsWritten(2, transaction,
            With(letters).InsertInto(w, w.C1, w.C2)
                .Values(1, 2)
                .Returning(w.C1, w.C2));
        await IsWritten(2, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2)
                .Values(1, 2)
                .Returning(w.C1, w.C2));
        await IsWritten(2, transaction, Select(w.C1, w.C2).From(w).Limit(1));
        await IsWritten(2, transaction, Select(Distinct, w.C1, w.C2).From(w));
        await IsWritten(2, transaction, With(letters).Select(w.C1, w.C2).From(w).Limit(1));
        await IsWritten(2, transaction, With(letters).Select(Distinct, w.C1, w.C2).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N2).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2) == Row(Literal(1), Literal(2))));
    });

    [Fact]
    public async Task Row_of_3_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones)
            .As("unnested", (N1, N2, N3) => new { N1, N2, N3 });
        var numbered = Unnest(ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, Number) => new { N1, N2, N3, Number });

        await IsWritten(3, transaction,
            InsertInto(w, w.C1, w.C2, w.C3)
                .Values(1, 2, 3)
                .Returning(w.C1, w.C2, w.C3));
        await IsWritten(3, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3)
                .Values(1, 2, 3)
                .Returning(w.C1, w.C2, w.C3));
        await IsWritten(3, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3)
                .Values(1, 2, 3)
                .Returning(w.C1, w.C2, w.C3));
        await IsWritten(3, transaction, Select(w.C1, w.C2, w.C3).From(w).Limit(1));
        await IsWritten(3, transaction, Select(Distinct, w.C1, w.C2, w.C3).From(w));
        await IsWritten(3, transaction, With(letters).Select(w.C1, w.C2, w.C3).From(w).Limit(1));
        await IsWritten(3, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N3).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3) == Row(Literal(1), Literal(2), Literal(3))));
    });

    [Fact]
    public async Task Row_of_4_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4) => new { N1, N2, N3, N4 });
        var numbered = Unnest(ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, Number) => new { N1, N2, N3, N4, Number });

        await IsWritten(4, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4)
                .Values(1, 2, 3, 4)
                .Returning(w.C1, w.C2, w.C3, w.C4));
        await IsWritten(4, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4)
                .Values(1, 2, 3, 4)
                .Returning(w.C1, w.C2, w.C3, w.C4));
        await IsWritten(4, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4)
                .Values(1, 2, 3, 4)
                .Returning(w.C1, w.C2, w.C3, w.C4));
        await IsWritten(4, transaction, Select(w.C1, w.C2, w.C3, w.C4).From(w).Limit(1));
        await IsWritten(4, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4).From(w));
        await IsWritten(4, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4).From(w).Limit(1));
        await IsWritten(4, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N4).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4) == Row(Literal(1), Literal(2), Literal(3), Literal(4))));
    });

    [Fact]
    public async Task Row_of_5_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5) => new { N1, N2, N3, N4, N5 });
        var numbered = Unnest(ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, Number) => new { N1, N2, N3, N4, N5, Number });

        await IsWritten(5, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5)
                .Values(1, 2, 3, 4, 5)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5));
        await IsWritten(5, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5)
                .Values(1, 2, 3, 4, 5)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5));
        await IsWritten(5, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5)
                .Values(1, 2, 3, 4, 5)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5));
        await IsWritten(5, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5).From(w).Limit(1));
        await IsWritten(5, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5).From(w));
        await IsWritten(5, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5).From(w).Limit(1));
        await IsWritten(5, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N5).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5))));
    });

    [Fact]
    public async Task Row_of_6_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6) => new { N1, N2, N3, N4, N5, N6 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, Number) => new { N1, N2, N3, N4, N5, N6, Number });

        await IsWritten(6, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6)
                .Values(1, 2, 3, 4, 5, 6)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6));
        await IsWritten(6, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6)
                .Values(1, 2, 3, 4, 5, 6)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6));
        await IsWritten(6, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6)
                .Values(1, 2, 3, 4, 5, 6)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6));
        await IsWritten(6, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6).From(w).Limit(1));
        await IsWritten(6, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6).From(w));
        await IsWritten(6, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6).From(w).Limit(1));
        await IsWritten(6, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N6).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6))));
    });

    [Fact]
    public async Task Row_of_7_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7) => new { N1, N2, N3, N4, N5, N6, N7 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, Number) => new { N1, N2, N3, N4, N5, N6, N7, Number });

        await IsWritten(7, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7)
                .Values(1, 2, 3, 4, 5, 6, 7)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7));
        await IsWritten(7, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7)
                .Values(1, 2, 3, 4, 5, 6, 7)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7));
        await IsWritten(7, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7)
                .Values(1, 2, 3, 4, 5, 6, 7)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7));
        await IsWritten(7, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7).From(w).Limit(1));
        await IsWritten(7, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7).From(w));
        await IsWritten(7, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7).From(w).Limit(1));
        await IsWritten(7, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N7).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7))));
    });

    [Fact]
    public async Task Row_of_8_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8) => new { N1, N2, N3, N4, N5, N6, N7, N8 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, Number });

        await IsWritten(8, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8)
                .Values(1, 2, 3, 4, 5, 6, 7, 8)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8));
        await IsWritten(8, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8)
                .Values(1, 2, 3, 4, 5, 6, 7, 8)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8));
        await IsWritten(8, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8)
                .Values(1, 2, 3, 4, 5, 6, 7, 8)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8));
        await IsWritten(8, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8).From(w).Limit(1));
        await IsWritten(8, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8).From(w));
        await IsWritten(8, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8).From(w).Limit(1));
        await IsWritten(8, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N8).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8))));
    });

    [Fact]
    public async Task Row_of_9_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, Number });

        await IsWritten(9, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9));
        await IsWritten(9, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9));
        await IsWritten(9, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9));
        await IsWritten(9, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9).From(w).Limit(1));
        await IsWritten(9, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9).From(w));
        await IsWritten(9, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9).From(w).Limit(1));
        await IsWritten(9, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N9).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9))));
    });

    [Fact]
    public async Task Row_of_10_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, Number });

        await IsWritten(10, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10));
        await IsWritten(10, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10));
        await IsWritten(10, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10));
        await IsWritten(10, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10).From(w).Limit(1));
        await IsWritten(10, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10).From(w));
        await IsWritten(10, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10).From(w).Limit(1));
        await IsWritten(10, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N10).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10))));
    });

    [Fact]
    public async Task Row_of_11_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, Number });

        await IsWritten(11, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11));
        await IsWritten(11, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11));
        await IsWritten(11, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11));
        await IsWritten(11, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11).From(w).Limit(1));
        await IsWritten(11, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11).From(w));
        await IsWritten(11, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11).From(w).Limit(1));
        await IsWritten(11, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N11).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11))));
    });

    [Fact]
    public async Task Row_of_12_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, Number });

        await IsWritten(12, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12));
        await IsWritten(12, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12));
        await IsWritten(12, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12));
        await IsWritten(12, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12).From(w).Limit(1));
        await IsWritten(12, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12).From(w));
        await IsWritten(12, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12).From(w).Limit(1));
        await IsWritten(12, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N12).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11), Literal(12))));
    });

    [Fact]
    public async Task Row_of_13_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, Number });

        await IsWritten(13, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13));
        await IsWritten(13, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13));
        await IsWritten(13, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13));
        await IsWritten(13, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13).From(w).Limit(1));
        await IsWritten(13, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13).From(w));
        await IsWritten(13, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13).From(w).Limit(1));
        await IsWritten(13, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N13).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11), Literal(12), Literal(13))));
    });

    [Fact]
    public async Task Row_of_14_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, Number });

        await IsWritten(14, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14));
        await IsWritten(14, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14));
        await IsWritten(14, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14));
        await IsWritten(14, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14).From(w).Limit(1));
        await IsWritten(14, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14).From(w));
        await IsWritten(14, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14).From(w).Limit(1));
        await IsWritten(14, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N14).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11), Literal(12), Literal(13), Literal(14))));
    });

    [Fact]
    public async Task Row_of_15_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15 });
        var numbered = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones).WithOrdinality()
            .As("numbered", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15, Number) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15, Number });

        await IsWritten(15, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15));
        await IsWritten(15, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15));
        await IsWritten(15, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15));
        await IsWritten(15, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15).From(w).Limit(1));
        await IsWritten(15, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15).From(w));
        await IsWritten(15, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15).From(w).Limit(1));
        await IsWritten(15, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N15).From(unnested)));
        Assert.Equal([1L], await transaction.Rows<long>(Select(numbered.Columns.Number).From(numbered)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11), Literal(12), Literal(13), Literal(14), Literal(15))));
    });

    [Fact]
    public async Task Row_of_16_columns() => await RolledBack(async transaction =>
    {
        var unnested = Unnest(ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones, ones)
            .As("unnested", (N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15, N16) => new { N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15, N16 });

        await IsWritten(16, transaction,
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16));
        await IsWritten(16, transaction,
            With(letters).InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16));
        await IsWritten(16, transaction,
            MergeInto(w).Using(letter).On(false).WhenNotMatched().ThenInsert(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16)
                .Values(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16)
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16));
        await IsWritten(16, transaction, Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16).From(w).Limit(1));
        await IsWritten(16, transaction, Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16).From(w));
        await IsWritten(16, transaction, With(letters).Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16).From(w).Limit(1));
        await IsWritten(16, transaction, With(letters).Select(Distinct, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16).From(w));
        Assert.Equal([1], await transaction.Rows<int>(Select(unnested.Columns.N16).From(unnested)));
        Assert.True(await Value(Row(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16) == Row(Literal(1), Literal(2), Literal(3), Literal(4), Literal(5), Literal(6), Literal(7), Literal(8), Literal(9),
            Literal(10), Literal(11), Literal(12), Literal(13), Literal(14), Literal(15), Literal(16))));
    });

    private static async Task IsWritten(int columns, DbTransaction transaction, Statement statement)
    {
        var row = (IDictionary<string, object>)Assert.Single(await transaction.Rows<dynamic>(statement));
        Assert.Equal(Enumerable.Range(1, columns).Select(number => ($"c{number}", (object)number)), row.Select(column => (column.Key, column.Value)));
    }

    private sealed record Letters(SqlExpression<string> Letter);
}
