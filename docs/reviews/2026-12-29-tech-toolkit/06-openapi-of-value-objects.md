# 6. Let the framework describe the value inside a value object

**Component:** `ValueObjectSchemas` of the Api package. **Kind:** bug fix and simplification.

## What is wrong today

A table maps seven types to a schema. Every other type falls to `string`, so the document contradicts the JSON:

| Value object over | JSON                     | Document today | Document with the proposal |
| ----------------- | ------------------------ | -------------- | -------------------------- |
| `bool`            | `true`                   | `string`       | `boolean`                  |
| `double`          | `1.5`                    | `string`       | `number`, `double`         |
| `short`           | `2`                      | `string`       | `integer`, `int16`         |
| `byte`            | `3`                      | `string`       | `integer`, `uint8`         |
| `DateTime`        | `"1970-01-01T00:00:00Z"` | `string`       | `string`, `date-time`      |
| `TimeOnly`        | `"01:02:00"`             | `string`       | `string`, `time`           |
| an enum           | `"Red"`                  | `string`       | the names of its members   |

A client generated from the document sends `"1.5"`, which `AddStrictJson` refuses.

I found two more gaps when I checked the proposal again:

| Member                                                       | Document today        | Document with the proposal    |
| ------------------------------------------------------------ | --------------------- | ----------------------------- |
| `Pieces? Pieces`, when no other member has the type `Pieces` | the schema is `{}`    | `integer`                     |
| `IReadOnlyList<Weight>`, `IReadOnlyList<Box>` for an enum    | an array of anything  | an array of `Weight` or `Box` |
| `IReadOnlyDictionary<string, Weight>`                        | an object of anything | an object of `Weight`         |

ASP.NET does not describe the items of a list when their type has a JSON converter of its own.

## Proposal

Since .NET 10 a transformer can ask for the schema of any type, with all other transformers applied. The table goes away:

```csharp
/// <summary>Describes a value object as the value it wraps, which is what JSON has in its place.</summary>
[TechnicalService]
internal sealed class ValueObjectSchemas : IOpenApiSchemaTransformer
{
    public async Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        // One of null and the value object, which has its own schema.
        if (schema.OneOf is { Count: > 0 })
            return;

        var type = Nullable.GetUnderlyingType(context.JsonTypeInfo.Type) ?? context.JsonTypeInfo.Type;
        if (ValueObjectJsonConverterFactory.ValueTypeOf(type) is not { } wrapped)
            return;

        var value = await context.GetOrCreateSchemaAsync(wrapped, parameterDescription: null, cancellationToken);
        schema.Properties = value.Properties;
        schema.Required = value.Required;
        schema.Type = value.Type;
        schema.Format = value.Format;
        schema.Pattern = value.Pattern;
        schema.Enum = value.Enum;
        schema.Items = value.Items;
        schema.AdditionalProperties = value.AdditionalProperties;
    }
}
```

A second transformer describes the items. `AddStrictJson` registers it, because its converters cause the gap:

```csharp
/// <summary>
/// Describes the items of a list and the values of a dictionary when they have a JSON converter of their own, as a value
/// object and an enum do. ASP.NET leaves them out.
/// </summary>
[TechnicalService]
internal sealed class ItemSchemas : IOpenApiSchemaTransformer
{
    public async Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        var type = context.JsonTypeInfo;
        if (type.Kind == JsonTypeInfoKind.Enumerable)
            schema.Items ??= await SchemaOf(type.ElementType!, context, cancellationToken);
        else if (type.Kind == JsonTypeInfoKind.Dictionary)
            schema.AdditionalProperties ??= await SchemaOf(type.ElementType!, context, cancellationToken);
    }

    private static async Task<OpenApiSchema> SchemaOf(Type item, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        var schema = await context.GetOrCreateSchemaAsync(item, parameterDescription: null, cancellationToken);

        return Nullable.GetUnderlyingType(item) is null || schema.Type?.HasFlag(JsonSchemaType.Null) == true
            ? schema
            : new OpenApiSchema { OneOf = [new OpenApiSchema { Type = JsonSchemaType.Null }, schema] };
    }
}
```

## Tests added

- `A_value_object_is_described_as_the_value_it_wraps`, for `bool`, `double`, `short`, `DateTime`, an enum, a list and a dictionary.
- `A_value_object_that_only_a_nullable_member_has_is_described_too`.
- `The_items_of_a_list_and_the_values_of_a_dictionary_are_described`, for value objects, enums, lists of lists, items that can be null and
  a type that contains a list of itself.
- `A_struct_needs_each_parameter_of_its_constructor_that_has_no_default_value`. `RequiredStructMembers` had no test: all
  seven of its mutants survived. The code is right; now a test says what it does.

The first three fail without the proposal. All of them pass in both orders of `AddStrictJson` and `AddOpenApiDocuments`.

## What changes for a caller

No code changes. The document gets more exact, so a client that is generated again can get other types, such as `number` instead of `string`.
