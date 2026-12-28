namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static RowSource<T1> Unnest<T1>(SqlExpression<T1[]> array1) => Rows<T1>("unnest", array1);

    public static RowSource<(T1, T2)> Unnest<T1, T2>(SqlExpression<T1[]> array1, SqlExpression<T2[]> array2) =>
        Rows<(T1, T2)>("unnest", array1, array2);

    public static RowSource<(T1, T2, T3)> Unnest<T1, T2, T3>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3) =>
        Rows<(T1, T2, T3)>("unnest", array1, array2, array3);

    public static RowSource<(T1, T2, T3, T4)> Unnest<T1, T2, T3, T4>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4) =>
        Rows<(T1, T2, T3, T4)>("unnest", array1, array2, array3, array4);

    public static RowSource<(T1, T2, T3, T4, T5)> Unnest<T1, T2, T3, T4, T5>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5) =>
        Rows<(T1, T2, T3, T4, T5)>("unnest", array1, array2, array3, array4, array5);

    public static RowSource<(T1, T2, T3, T4, T5, T6)> Unnest<T1, T2, T3, T4, T5, T6>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6) =>
        Rows<(T1, T2, T3, T4, T5, T6)>("unnest", array1, array2, array3, array4, array5, array6);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7)> Unnest<T1, T2, T3, T4, T5, T6, T7>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7)>("unnest", array1, array2, array3, array4, array5, array6, array7);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11,
        SqlExpression<T12[]> array12) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11, array12);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11,
        SqlExpression<T12[]> array12, SqlExpression<T13[]> array13) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11, array12, array13);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11,
        SqlExpression<T12[]> array12, SqlExpression<T13[]> array13, SqlExpression<T14[]> array14) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11, array12, array13, array14);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11,
        SqlExpression<T12[]> array12, SqlExpression<T13[]> array13, SqlExpression<T14[]> array14,
        SqlExpression<T15[]> array15) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11, array12, array13, array14, array15);

    public static RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Unnest<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        SqlExpression<T1[]> array1, SqlExpression<T2[]> array2, SqlExpression<T3[]> array3, SqlExpression<T4[]> array4,
        SqlExpression<T5[]> array5, SqlExpression<T6[]> array6, SqlExpression<T7[]> array7, SqlExpression<T8[]> array8,
        SqlExpression<T9[]> array9, SqlExpression<T10[]> array10, SqlExpression<T11[]> array11,
        SqlExpression<T12[]> array12, SqlExpression<T13[]> array13, SqlExpression<T14[]> array14,
        SqlExpression<T15[]> array15, SqlExpression<T16[]> array16) =>
        Rows<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)>("unnest", array1, array2, array3, array4, array5, array6, array7, array8, array9, array10, array11, array12, array13, array14, array15, array16);

    public static SqlRow<(T1, T2)> Row<T1, T2>(SqlExpression<T1> value1, SqlExpression<T2> value2) => new(value1, value2);

    public static SqlRow<(T1, T2, T3)> Row<T1, T2, T3>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3) =>
        new(value1, value2, value3);

    public static SqlRow<(T1, T2, T3, T4)> Row<T1, T2, T3, T4>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4) =>
        new(value1, value2, value3, value4);

    public static SqlRow<(T1, T2, T3, T4, T5)> Row<T1, T2, T3, T4, T5>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5) =>
        new(value1, value2, value3, value4, value5);

    public static SqlRow<(T1, T2, T3, T4, T5, T6)> Row<T1, T2, T3, T4, T5, T6>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6) =>
        new(value1, value2, value3, value4, value5, value6);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7)> Row<T1, T2, T3, T4, T5, T6, T7>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7) =>
        new(value1, value2, value3, value4, value5, value6, value7);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8)> Row<T1, T2, T3, T4, T5, T6, T7, T8>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11, SqlExpression<T12> value12) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11, value12);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11, SqlExpression<T12> value12,
        SqlExpression<T13> value13) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11, value12, value13);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11, SqlExpression<T12> value12,
        SqlExpression<T13> value13, SqlExpression<T14> value14) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11, value12, value13, value14);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11, SqlExpression<T12> value12,
        SqlExpression<T13> value13, SqlExpression<T14> value14, SqlExpression<T15> value15) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11, value12, value13, value14, value15);

    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(
        SqlExpression<T1> value1, SqlExpression<T2> value2, SqlExpression<T3> value3, SqlExpression<T4> value4,
        SqlExpression<T5> value5, SqlExpression<T6> value6, SqlExpression<T7> value7, SqlExpression<T8> value8,
        SqlExpression<T9> value9, SqlExpression<T10> value10, SqlExpression<T11> value11, SqlExpression<T12> value12,
        SqlExpression<T13> value13, SqlExpression<T14> value14, SqlExpression<T15> value15, SqlExpression<T16> value16) =>
        new(value1, value2, value3, value4, value5, value6, value7, value8, value9, value10, value11, value12, value13, value14, value15, value16);

    [ConstantsOnly]
    public static SqlRow<(T1, T2)> Row<T1, T2>(T1 value1, T2 value2)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> =>
        new(Literals.Of(value1), Literals.Of(value2));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3)> Row<T1, T2, T3>(T1 value1, T2 value2, T3 value3)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4)> Row<T1, T2, T3, T4>(T1 value1, T2 value2, T3 value3, T4 value4)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5)> Row<T1, T2, T3, T4, T5>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6)> Row<T1, T2, T3, T4, T5, T6>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7)> Row<T1, T2, T3, T4, T5, T6, T7>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8)> Row<T1, T2, T3, T4, T5, T6, T7, T8>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11, T12 value12)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> where T12 : IEquatable<T12> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11), Literals.Of(value12));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11, T12 value12, T13 value13)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> where T12 : IEquatable<T12>
        where T13 : IEquatable<T13> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11), Literals.Of(value12), Literals.Of(value13));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11, T12 value12, T13 value13, T14 value14)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> where T12 : IEquatable<T12>
        where T13 : IEquatable<T13> where T14 : IEquatable<T14> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11), Literals.Of(value12), Literals.Of(value13), Literals.Of(value14));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11, T12 value12, T13 value13, T14 value14, T15 value15)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> where T12 : IEquatable<T12>
        where T13 : IEquatable<T13> where T14 : IEquatable<T14> where T15 : IEquatable<T15> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11), Literals.Of(value12), Literals.Of(value13), Literals.Of(value14), Literals.Of(value15));

    [ConstantsOnly]
    public static SqlRow<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> Row<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(T1 value1, T2 value2, T3 value3, T4 value4, T5 value5, T6 value6, T7 value7, T8 value8, T9 value9, T10 value10, T11 value11, T12 value12, T13 value13, T14 value14, T15 value15, T16 value16)
        where T1 : IEquatable<T1> where T2 : IEquatable<T2> where T3 : IEquatable<T3> where T4 : IEquatable<T4>
        where T5 : IEquatable<T5> where T6 : IEquatable<T6> where T7 : IEquatable<T7> where T8 : IEquatable<T8>
        where T9 : IEquatable<T9> where T10 : IEquatable<T10> where T11 : IEquatable<T11> where T12 : IEquatable<T12>
        where T13 : IEquatable<T13> where T14 : IEquatable<T14> where T15 : IEquatable<T15> where T16 : IEquatable<T16> =>
        new(Literals.Of(value1), Literals.Of(value2), Literals.Of(value3), Literals.Of(value4), Literals.Of(value5),
            Literals.Of(value6), Literals.Of(value7), Literals.Of(value8), Literals.Of(value9), Literals.Of(value10),
            Literals.Of(value11), Literals.Of(value12), Literals.Of(value13), Literals.Of(value14), Literals.Of(value15),
            Literals.Of(value16));
}
