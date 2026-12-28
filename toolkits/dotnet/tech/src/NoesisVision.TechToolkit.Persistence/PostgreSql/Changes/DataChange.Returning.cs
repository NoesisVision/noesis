namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public partial class DataChange
{
    public Statement<T1> Returning<T1>(SqlExpression<T1> column1) => ReturningRow<T1>(column1);

    public Statement<(T1, T2)> Returning<T1, T2>(SqlExpression<T1> column1, SqlExpression<T2> column2) =>
        ReturningRow<(T1, T2)>(column1, column2);

    public Statement<(T1, T2, T3)> Returning<T1, T2, T3>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3) =>
        ReturningRow<(T1, T2, T3)>(column1, column2, column3);

    public Statement<(T1, T2, T3, T4)> Returning<T1, T2, T3, T4>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4) =>
        ReturningRow<(T1, T2, T3, T4)>(column1, column2, column3, column4);

    public Statement<(T1, T2, T3, T4, T5)> Returning<T1, T2, T3, T4, T5>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5) =>
        ReturningRow<(T1, T2, T3, T4, T5)>(column1, column2, column3, column4, column5);

    public Statement<(T1, T2, T3, T4, T5, T6)> Returning<T1, T2, T3, T4, T5, T6>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6)>(column1, column2, column3, column4, column5, column6);

    public Statement<(T1, T2, T3, T4, T5, T6, T7)> Returning<T1, T2, T3, T4, T5, T6, T7>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7)>(column1, column2, column3, column4, column5, column6, column7);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8)> Returning<T1, T2, T3, T4, T5, T6, T7, T8>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8)>(column1, column2, column3, column4, column5, column6, column7, column8);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9)>(column1, column2, column3, column4, column5, column6, column7, column8, column9);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11, SqlExpression<T12> column12) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);

    public Statement<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Returning<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        SqlExpression<T1> column1, SqlExpression<T2> column2, SqlExpression<T3> column3, SqlExpression<T4> column4,
        SqlExpression<T5> column5, SqlExpression<T6> column6, SqlExpression<T7> column7, SqlExpression<T8> column8,
        SqlExpression<T9> column9, SqlExpression<T10> column10, SqlExpression<T11> column11,
        SqlExpression<T12> column12, SqlExpression<T13> column13, SqlExpression<T14> column14,
        SqlExpression<T15> column15, SqlExpression<T16> column16) =>
        ReturningRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)>(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);
}
