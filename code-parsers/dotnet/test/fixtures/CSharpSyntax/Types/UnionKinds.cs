using System.Runtime.CompilerServices;

namespace CSharpSyntax.Types;

public class UnionCaseClass;

public record UnionCaseRecord(int Value);

public union UnionOfTwoCases(UnionCaseClass, UnionCaseRecord);

public readonly union ReadonlyUnionWithMembers(UnionCaseClass, UnionCaseRecord, int)
{
    public bool UnionMethod() => this is UnionCaseClass;

    public int UnionProperty => 1;
}

public union GenericUnion<T>(T, string) where T : class;

[Obsolete("attribute on a union")]
public partial union PartialUnionWithInterface(UnionCaseClass, string) : IComparable
{
    public int CompareTo(object? obj) => 0;
}

public partial union PartialUnionWithInterface;

public class ClassWithNestedUnion
{
    public union NestedUnion(NestedCase, UnionCaseClass);

    public record NestedCase;

    private readonly NestedUnion _field = new NestedCase();

    public bool UsesUnion(UnionOfTwoCases value) => value is UnionCaseRecord { Value: 1 };

    public bool CallsThroughUnion(ReadonlyUnionWithMembers value) => value.UnionMethod();
}

public union UnionWithNullableValueCase(int?, string);

file union FileLocalUnion(UnionCaseClass, string);

public class ClassUsingFileLocalUnion
{
    private readonly object _fileLocalUnion = new FileLocalUnion("case");
}

public class GenericClassWithNestedUnion<T> where T : class
{
    public union NestedUnionInGenericType(T, string);
}

// A custom union type: a class the [Union] attribute marks, with the members the pattern needs.
[Union]
public class CustomUnionClass : IUnion
{
    public CustomUnionClass(UnionCaseClass value) => Value = value;

    public CustomUnionClass(string value) => Value = value;

    public object? Value { get; }
}
