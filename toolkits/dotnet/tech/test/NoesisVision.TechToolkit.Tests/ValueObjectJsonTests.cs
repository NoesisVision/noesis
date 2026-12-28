using System.Text.Json;
using NoesisVision.TechToolkit.Domain;
using NoesisVision.TechToolkit.Json;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ValueObjectJsonTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new ValueObjectJsonConverterFactory() } };

    [Fact]
    public void A_value_object_is_written_and_read_as_its_value()
    {
        var line = new Line(new Sku("paper"), new Quantity(3));

        var json = JsonSerializer.Serialize(line, Json);

        Assert.Equal("""{"sku":"paper","quantity":3}""", json);
        Assert.Equal(line, JsonSerializer.Deserialize<Line>(json, Json));
    }

    [Fact]
    public void A_value_that_the_value_object_refuses_is_a_json_error_with_its_message_and_path()
    {
        var error = Assert.Throws<JsonException>(() => JsonSerializer.Deserialize<Line>("""{"sku":"paper","quantity":0}""", Json));

        Assert.Equal("A quantity must be positive.", error.Message);
        Assert.Equal("$.quantity", error.Path);
        Assert.IsType<FixableDomainError>(error.InnerException);
    }

    [Fact]
    public void A_null_for_a_value_object_is_a_json_error()
    {
        var error = Assert.Throws<JsonException>(() => JsonSerializer.Deserialize<Line>("""{"sku":null,"quantity":1}""", Json));

        Assert.Equal("$.sku", error.Path);
    }

    [Fact]
    public void A_value_object_without_a_constructor_that_takes_its_value_cannot_be_read()
    {
        var error = Assert.Throws<TypeInitializationException>(() => JsonSerializer.Deserialize<Opaque>("1", Json));

        Assert.Equal("Opaque needs a public constructor that takes its Int32 value.", error.InnerException!.Message);
    }

    private sealed record Line(Sku Sku, Quantity Quantity);

    private readonly record struct Sku(string Value) : ValueObject<string>;

    private readonly record struct Quantity : ValueObject<int>
    {
        public Quantity(int value) => Value = value;

        public int Value { get; init => field = value > 0 ? value : throw new FixableDomainError("A quantity must be positive.", "quantity-not-positive"); }
    }

    private readonly record struct Opaque : ValueObject<int>
    {
        public int Value { get; init; }
    }
}
