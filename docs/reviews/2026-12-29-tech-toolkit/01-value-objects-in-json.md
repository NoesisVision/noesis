# 1. Read and write a value object with the converter of its value

**Component:** `ValueObjectJsonConverterFactory`, `ValueObjects`.
**Kind:** bug fix, performance, new capability. **Breaking:** one detail, see "What changes for a caller".

## What is wrong today

1. **A value of the wrong type loses the path of its member.** The converter calls `JsonSerializer.Deserialize` for the
   wrapped value. That nested call sets the path `$` on its `JsonException`, and the outer serializer keeps it.

   ```text
   {"id":"x","quantities":[1]}        path '$'      expected '$.id'
   {"id":"6f1b…","quantities":[1,"two"]}  path '$'  expected '$.quantities[1]'
   ```

   Over HTTP the client gets `{"":["unreadable"]}` for a malformed `OrderId`, but `{"id":["unreadable"]}` for a plain
   `Guid`. No test covers this case: the tests check only a value that the constructor refuses, and that path is right.

2. **A value object cannot be the key of a dictionary.** Both directions throw `NotSupportedException`, although the
   README says that messages carry value objects.
3. **A value object without a matching constructor throws `TypeInitializationException`.** The useful message is hidden
   in an inner exception. `DesignError` is the toolkit's own type for a mistake in the code.
4. **Each value costs a lookup.** The nested call looks up the type information for every value.

## Proposal

The factory passes the converter of the wrapped value to the constructor of the value object's converter. There is no
nested call, so the serializer sees one read and gives the right path. `EnumMemberJsonConverterFactory` in the Api package
already has the same shape.

```csharp
    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options)
    {
        var value = ValueTypeOf(typeToConvert)!;

        return (JsonConverter)Activator.CreateInstance(
            typeof(ValueObjectJsonConverter<,>).MakeGenericType(typeToConvert, value), options.GetConverter(value))!;
    }
}

[TechnicalService]
internal sealed class ValueObjectJsonConverter<TValueObject, TValue>(JsonConverter<TValue> value) : JsonConverter<TValueObject>
    where TValueObject : ValueObject<TValue>
{
    public override TValueObject Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.Null
            ? throw new JsonException("A value is required.")
            : Created(value.Read(ref reader, typeof(TValue), options)!);

    public override void Write(Utf8JsonWriter writer, TValueObject valueObject, JsonSerializerOptions options) =>
        value.Write(writer, valueObject.Value, options);

    public override TValueObject ReadAsPropertyName(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        Created(value.ReadAsPropertyName(ref reader, typeof(TValue), options));

    public override void WriteAsPropertyName(Utf8JsonWriter writer, TValueObject valueObject, JsonSerializerOptions options) =>
        value.WriteAsPropertyName(writer, valueObject.Value!, options);

    private static TValueObject Created(TValue value)
    {
        try
        {
            return ValueObjects.Create<TValueObject, TValue>(value);
        }
        catch (DomainError error)
        {
            throw new JsonException(error.Message, error);
        }
    }
}
```

`ValueObjects` compiles the call of the constructor once, and reports a missing one when the value is created:

```csharp
using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Creates value objects from their values.</summary>
[TechnicalService]
public static class ValueObjects
{
    /// <summary>
    /// Parses the value of <typeparamref name="TValueObject"/> from <paramref name="text"/>, in the invariant culture, and
    /// calls the constructor that takes the value. False when the text cannot be parsed, or when the constructor refuses
    /// the value with a <see cref="DomainError"/>.
    /// </summary>
    public static bool TryParse<TValueObject, TValue>(string? text, [MaybeNullWhen(false)] out TValueObject valueObject)
        where TValueObject : ValueObject<TValue>
        where TValue : IParsable<TValue>
    {
        valueObject = default;
        if (!TValue.TryParse(text, CultureInfo.InvariantCulture, out var value))
            return false;

        try
        {
            valueObject = Constructor<TValueObject, TValue>.Create(value);
            return true;
        }
        catch (DomainError)
        {
            return false;
        }
    }

    /// <summary>Calls the constructor of <typeparamref name="TValueObject"/> that takes the value.</summary>
    internal static TValueObject Create<TValueObject, TValue>(TValue value) where TValueObject : ValueObject<TValue> =>
        Constructor<TValueObject, TValue>.Create(value);

    private static class Constructor<TValueObject, TValue> where TValueObject : ValueObject<TValue>
    {
        private static readonly Func<TValue, TValueObject>? Compiled = Compile();

        public static Func<TValue, TValueObject> Create => Compiled ?? throw new DesignError(
            $"{typeof(TValueObject).Name} needs a public constructor that takes its {typeof(TValue).Name} value.");

        private static Func<TValue, TValueObject>? Compile()
        {
            if (typeof(TValueObject).GetConstructor([typeof(TValue)]) is not { } constructor)
                return null;

            var value = Expression.Parameter(typeof(TValue));
            return Expression.Lambda<Func<TValue, TValueObject>>(Expression.New(constructor, value), value).Compile();
        }
    }
}
```

## Measured

100 objects with three value objects each (`Guid`, `string`, `int`), Release, .NET 10, median of 15 rounds:

| Operation |  Before |   After | Bare values |
| --------- | ------: | ------: | ----------: |
| Write     | 22.1 µs | 11.4 µs |     11.7 µs |
| Read      | 69.2 µs | 34.8 µs |     33.0 µs |

Allocations do not change (7.8 KB and 23.4 KB). A value object now costs the same as the value it wraps.

## What changes for a caller

- `NumberHandling` of the options no longer reaches a wrapped number: with web defaults and without `AddStrictJson`, the
  text `"3"` is refused for a value object over `int`. `AddStrictJson` sets `Strict`, so nothing changes there.
- A malformed value object is reported under its own member.

## Tests added

- `A_value_of_the_wrong_type_is_a_json_error_with_the_path_of_its_member`
- `A_value_object_is_the_key_of_a_dictionary_as_its_value`
- `A_key_that_the_value_object_refuses_is_a_json_error_with_its_message`
- `A_value_object_without_a_constructor_that_takes_its_value_cannot_be_read` now expects `DesignError`.

## Rejected on the way

- **`T Value { get; }` instead of `{ get; init; }` in `ValueObject<T>`.** It would let a value object check its value in the
  constructor only, without the `init => field = …` block. But System.Text.Json without this converter then reads such a
  struct as an **empty value and throws nothing**: a `Guid` came back as `00000000-…`. With `init` the value survives. The
  longer form earns its lines, so the contract stays as it is.
- **A cached `JsonTypeInfo<T>`.** It keeps the nested call, and so the wrong path, and it was slower: about 20 µs for the write.
- **A shared `TryParse` in the interface.** It binds at run time, but the ASP.NET analyzer stops the build with `ASP0020`.
  A default implementation of `IParsable<T>` in the interface fails when the endpoint is built. The one line per
  value object stays.
