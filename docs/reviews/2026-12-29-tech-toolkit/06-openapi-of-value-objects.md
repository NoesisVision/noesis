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

## Proposal

Since .NET 10 a transformer can ask for the schema of any type, with all other transformers applied. The table goes away:

```csharp
/// <summary>Describes a value object as the value it wraps, which is what JSON has in its place.</summary>
[TechnicalService]
internal sealed class ValueObjectSchemas : IOpenApiSchemaTransformer
{
    public async Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (ValueObjectJsonConverterFactory.ValueTypeOf(context.JsonTypeInfo.Type) is not { } type)
            return;

        var value = await context.GetOrCreateSchemaAsync(type, parameterDescription: null, cancellationToken);
        schema.Properties = value.Properties;
        schema.Required = value.Required;
        schema.Type = value.Type;
        schema.Format = value.Format;
        schema.Pattern = value.Pattern;
        schema.Enum = value.Enum;
        schema.Items = value.Items;
    }
}
```

## Tests added

- `A_value_object_is_described_as_the_value_it_wraps`, for `bool`, `double`, `int` and `DateOnly`.
- `A_struct_needs_each_parameter_of_its_constructor_that_has_no_default_value`. `RequiredStructMembers` had no test: all
  seven of its mutants survived. The code is right; now a test says what it does.
