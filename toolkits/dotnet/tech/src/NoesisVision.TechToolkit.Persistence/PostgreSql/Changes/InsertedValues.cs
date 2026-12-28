using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The rows of an <c>insert</c>. Call <c>Values</c> once for each row.</summary>
[TechnicalService]
public static class InsertedValues
{
    extension<TColumns, TNext>(TakesValues<Named<TColumns>, TNext> insert)
    {
        /// <summary>A value for each named column: <c>InsertInto(items, items.Row).Values(OrderItemRow.Parameters)</c>.</summary>
        [OverloadResolutionPriority(1)]
        public TNext Values(TColumns values) => insert.Add($"({Shapes.ValuesOf(values)})");
    }

    extension<T1, TNext>(TakesValues<T1, TNext> insert)
    {
        public TNext Values(Assigned<T1> value1) => insert.Add($"({value1.Text})");
    }

    extension<T1, T2, TNext>(TakesValues<(T1, T2), TNext> insert)
    {
        public TNext Values(Assigned<T1> value1, Assigned<T2> value2) => insert.Add($"({value1.Text}, {value2.Text})");
    }

    extension<T1, T2, T3, TNext>(TakesValues<(T1, T2, T3), TNext> insert)
    {
        public TNext Values(Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text})");
    }

    extension<T1, T2, T3, T4, TNext>(TakesValues<(T1, T2, T3, T4), TNext> insert)
    {
        public TNext Values(Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text})");
    }

    extension<T1, T2, T3, T4, T5, TNext>(TakesValues<(T1, T2, T3, T4, T5), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11, Assigned<T12> value12) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text}, {value12.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11, Assigned<T12> value12, Assigned<T13> value13) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text}, {value12.Text}, {value13.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11, Assigned<T12> value12, Assigned<T13> value13, Assigned<T14> value14) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text}, {value12.Text}, {value13.Text}, {value14.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11, Assigned<T12> value12, Assigned<T13> value13, Assigned<T14> value14,
            Assigned<T15> value15) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text}, {value12.Text}, {value13.Text}, {value14.Text}, {value15.Text})");
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16, TNext>(TakesValues<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16), TNext> insert)
    {
        public TNext Values(
            Assigned<T1> value1, Assigned<T2> value2, Assigned<T3> value3, Assigned<T4> value4, Assigned<T5> value5,
            Assigned<T6> value6, Assigned<T7> value7, Assigned<T8> value8, Assigned<T9> value9, Assigned<T10> value10,
            Assigned<T11> value11, Assigned<T12> value12, Assigned<T13> value13, Assigned<T14> value14,
            Assigned<T15> value15, Assigned<T16> value16) =>
            insert.Add($"({value1.Text}, {value2.Text}, {value3.Text}, {value4.Text}, {value5.Text}, {value6.Text}, {value7.Text}, {value8.Text}, {value9.Text}, {value10.Text}, {value11.Text}, {value12.Text}, {value13.Text}, {value14.Text}, {value15.Text}, {value16.Text})");
    }
}
