namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public sealed partial class WhenNotMatched
{
    public MergeInsert<T1> ThenInsert<T1>(Column<T1> column1) => InsertRow<T1>(column1);

    public MergeInsert<(T1, T2)> ThenInsert<T1, T2>(Column<T1> column1, Column<T2> column2) =>
        InsertRow<(T1, T2)>(column1, column2);

    public MergeInsert<(T1, T2, T3)> ThenInsert<T1, T2, T3>(Column<T1> column1, Column<T2> column2, Column<T3> column3) =>
        InsertRow<(T1, T2, T3)>(column1, column2, column3);

    public MergeInsert<(T1, T2, T3, T4)> ThenInsert<T1, T2, T3, T4>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4) =>
        InsertRow<(T1, T2, T3, T4)>(column1, column2, column3, column4);

    public MergeInsert<(T1, T2, T3, T4, T5)> ThenInsert<T1, T2, T3, T4, T5>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5) =>
        InsertRow<(T1, T2, T3, T4, T5)>(column1, column2, column3, column4, column5);

    public MergeInsert<(T1, T2, T3, T4, T5, T6)> ThenInsert<T1, T2, T3, T4, T5, T6>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6) =>
        InsertRow<(T1, T2, T3, T4, T5, T6)>(column1, column2, column3, column4, column5, column6);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7)> ThenInsert<T1, T2, T3, T4, T5, T6, T7>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7)>(column1, column2, column3, column4, column5, column6, column7);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8)>(column1, column2, column3, column4, column5, column6, column7, column8);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9)>(column1, column2, column3, column4, column5, column6, column7, column8, column9);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11, Column<T12> column12) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11, Column<T12> column12, Column<T13> column13) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14, Column<T15> column15) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);

    public MergeInsert<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> ThenInsert<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        Column<T1> column1, Column<T2> column2, Column<T3> column3, Column<T4> column4, Column<T5> column5,
        Column<T6> column6, Column<T7> column7, Column<T8> column8, Column<T9> column9, Column<T10> column10,
        Column<T11> column11, Column<T12> column12, Column<T13> column13, Column<T14> column14, Column<T15> column15,
        Column<T16> column16) =>
        InsertRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);

    private MergeInsert<TRow> InsertRow<TRow>(Column column, params Column[] columns) =>
        new($"{_text} then insert ({Lists.NamesOf(column, columns)})");
}
