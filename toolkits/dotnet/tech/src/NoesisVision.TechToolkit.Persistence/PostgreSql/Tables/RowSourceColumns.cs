using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// The names of the columns of a function or a list of values in <c>from</c>:
/// <c>Unnest(ids, skus).As("item", (Id, Sku) => new { Id, Sku })</c>.
/// </summary>
[TechnicalService]
public static class RowSourceColumns
{
    extension<T1>(RowSource<T1> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(string alias, Func<Column<T1>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            return rows.Named(alias, names(column1), column1);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, long)> WithOrdinality() => rows.Numbered<(T1, long)>();
    }

    extension<T1, T2>(RowSource<(T1, T2)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(string alias, Func<Column<T1>, Column<T2>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            return rows.Named(alias, names(column1, column2), column1, column2);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, long)> WithOrdinality() => rows.Numbered<(T1, T2, long)>();
    }

    extension<T1, T2, T3>(RowSource<(T1, T2, T3)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(string alias, Func<Column<T1>, Column<T2>, Column<T3>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            return rows.Named(alias, names(column1, column2, column3), column1, column2, column3);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, long)>();
    }

    extension<T1, T2, T3, T4>(RowSource<(T1, T2, T3, T4)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            return rows.Named(alias, names(column1, column2, column3, column4), column1, column2, column3, column4);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, long)>();
    }

    extension<T1, T2, T3, T4, T5>(RowSource<(T1, T2, T3, T4, T5)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            return rows.Named(alias, names(column1, column2, column3, column4, column5), column1, column2, column3, column4, column5);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6>(RowSource<(T1, T2, T3, T4, T5, T6)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6), column1, column2, column3, column4, column5, column6);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7>(RowSource<(T1, T2, T3, T4, T5, T6, T7)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7), column1, column2, column3, column4, column5, column6, column7);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8), column1, column2, column3, column4, column5, column6, column7, column8);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9), column1, column2, column3, column4, column5, column6, column7, column8, column9);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, Column<T12>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            Column<T12> column12 = new(null, "column12");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, Column<T12>, Column<T13>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            Column<T12> column12 = new(null, "column12");
            Column<T13> column13 = new(null, "column13");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, Column<T12>, Column<T13>, Column<T14>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            Column<T12> column12 = new(null, "column12");
            Column<T13> column13 = new(null, "column13");
            Column<T14> column14 = new(null, "column14");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, Column<T12>, Column<T13>, Column<T14>, Column<T15>, TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            Column<T12> column12 = new(null, "column12");
            Column<T13> column13 = new(null, "column13");
            Column<T14> column14 = new(null, "column14");
            Column<T15> column15 = new(null, "column15");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15);
        }

        /// <summary>Adds the number of each row, counted from 1, as the last column.</summary>
        public RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, long)> WithOrdinality() => rows.Numbered<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, long)>();
    }

    extension<T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16>(RowSource<(T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16)> rows)
    {
        public DerivedTable<TColumns> As<TColumns>(
            string alias,
            Func<Column<T1>, Column<T2>, Column<T3>, Column<T4>, Column<T5>, Column<T6>, Column<T7>, Column<T8>,
            Column<T9>, Column<T10>, Column<T11>, Column<T12>, Column<T13>, Column<T14>, Column<T15>, Column<T16>,
            TColumns> names)
        {
            Column<T1> column1 = new(null, "column1");
            Column<T2> column2 = new(null, "column2");
            Column<T3> column3 = new(null, "column3");
            Column<T4> column4 = new(null, "column4");
            Column<T5> column5 = new(null, "column5");
            Column<T6> column6 = new(null, "column6");
            Column<T7> column7 = new(null, "column7");
            Column<T8> column8 = new(null, "column8");
            Column<T9> column9 = new(null, "column9");
            Column<T10> column10 = new(null, "column10");
            Column<T11> column11 = new(null, "column11");
            Column<T12> column12 = new(null, "column12");
            Column<T13> column13 = new(null, "column13");
            Column<T14> column14 = new(null, "column14");
            Column<T15> column15 = new(null, "column15");
            Column<T16> column16 = new(null, "column16");
            return rows.Named(alias, names(column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16), column1, column2, column3, column4, column5, column6, column7, column8, column9, column10, column11, column12, column13, column14, column15, column16);
        }
    }
}
