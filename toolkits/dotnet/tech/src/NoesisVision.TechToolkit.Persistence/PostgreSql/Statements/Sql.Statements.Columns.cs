namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static AfterSelect<T1> Select<T1>(SqlExpression<T1> column1) => Start.Select(column1);

    public static AfterSelect<(T1, T2)> Select<T1, T2>(SqlExpression<T1> column1, SqlExpression<T2> column2) =>
        Start.Select(column1, column2);

    public static AfterSelect<(T1, T2, T3)> Select<T1, T2, T3>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3) =>
        Start.Select(column1, column2, column3);

    public static AfterSelect<(T1, T2, T3, T4)> Select<T1, T2, T3, T4>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4) =>
        Start.Select(column1, column2, column3, column4);

    public static AfterSelect<(T1, T2, T3, T4, T5)> Select<T1, T2, T3, T4, T5>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5) =>
        Start.Select(column1, column2, column3, column4, column5);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6)> Select<T1, T2, T3, T4, T5, T6>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6) =>
        Start.Select(column1, column2, column3, column4, column5, column6);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7)> Select<T1, T2, T3, T4, T5, T6, T7>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8)> Select<T1, T2, T3, T4, T5, T6, T7, T8>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11, SqlExpression<T12> column12) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15, SqlExpression<T16> column16) =>
        Start.Select(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);

    public static AfterSelect<T1> Select<T1>(DistinctClause distinct, SqlExpression<T1> column1) =>
        Start.Select(distinct, column1);

    public static AfterSelect<(T1, T2)> Select<T1, T2>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2) =>
        Start.Select(distinct, column1, column2);

    public static AfterSelect<(T1, T2, T3)> Select<T1, T2, T3>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3) =>
        Start.Select(distinct, column1, column2, column3);

    public static AfterSelect<(T1, T2, T3, T4)> Select<T1, T2, T3, T4>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4) =>
        Start.Select(distinct, column1, column2, column3, column4);

    public static AfterSelect<(T1, T2, T3, T4, T5)> Select<T1, T2, T3, T4, T5>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5) =>
        Start.Select(distinct, column1, column2, column3, column4, column5);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6)> Select<T1, T2, T3, T4, T5, T6>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7)> Select<T1, T2, T3, T4, T5, T6, T7>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8)> Select<T1, T2, T3, T4, T5, T6, T7, T8>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);

    public static AfterSelect<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Select<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        DistinctClause distinct, SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3,
        SqlExpression<T4> column4, SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7,
        SqlExpression<T8> column8, SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15, SqlExpression<T16> column16) =>
        Start.Select(distinct, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);

    public static InsertTarget<T1> InsertInto<T1>(TargetTable table, Column<T1> column1) => Start.InsertInto(table, column1);

    public static InsertTarget<(T1, T2)> InsertInto<T1, T2>(TargetTable table, Column<T1> column1, Column<T2> column2) =>
        Start.InsertInto(table, column1, column2);

    public static InsertTarget<(T1, T2, T3)> InsertInto<T1, T2, T3>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3) =>
        Start.InsertInto(table, column1, column2, column3);

    public static InsertTarget<(T1, T2, T3, T4)> InsertInto<T1, T2, T3, T4>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4) =>
        Start.InsertInto(table, column1, column2, column3, column4);

    public static InsertTarget<(T1, T2, T3, T4, T5)> InsertInto<T1, T2, T3, T4, T5>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6)> InsertInto<T1, T2, T3, T4, T5, T6>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7)> InsertInto<T1, T2, T3, T4, T5, T6, T7>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11, Column<T12> column12) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11, Column<T12> column12, Column<T13> column13) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14,
        Column<T15> column15) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);

    public static InsertTarget<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> InsertInto<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        TargetTable table, Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4,
        Column<T5> column5, Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9,
        Column<T10> column10, Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14,
        Column<T15> column15, Column<T16> column16) =>
        Start.InsertInto(table, column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);
}
