using NoesisVision.TechToolkit.Analyzers;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ValueObjectTextTests
{
    [Theory]
    [InlineData("readonly record struct Sku(string Value) : ValueObject<string>;")]
    [InlineData("sealed record Sku(string Value) : ValueObject<string>;")]
    [InlineData("readonly struct Sku : ValueObject<string> { public string Value { get; init; } }")]
    [InlineData("sealed class Sku : ValueObject<string> { public required string Value { get; init; } }")]
    [InlineData("readonly record struct Sku(string Value) : Code;")]
    [InlineData("sealed record Sku(string Value) : Text(Value);")]
    [InlineData("readonly record struct Sku(string Value) : ValueObject<string> { public string ToString(string format) => Value; }")]
    [InlineData("sealed class Sku : ValueObject<string> { public required string Value { get; init; } public new string ToString() => Value; }")]
    public async Task A_value_object_without_a_text_of_its_own_is_an_error(string type) =>
        Assert.Equal(["TECH102 at Sku"], await ProblemsIn(type));

    [Theory]
    [InlineData("readonly record struct Sku(string Value) : ValueObject<string> { public override string ToString() => Value; }")]
    [InlineData("sealed class Sku : ValueObject<string> { public required string Value { get; init; } public override string ToString() => Value; }")]
    [InlineData("sealed record Sku(string Value) : SealedText(Value);")]
    [InlineData("sealed class Sku : TextClass;")]
    [InlineData("abstract record Sku(string Value) : ValueObject<string>;")]
    [InlineData("interface Sku : ValueObject<string>;")]
    [InlineData("readonly record struct Sku(string Value);")]
    public async Task Any_other_type_is_not(string type) => Assert.Empty(await ProblemsIn(type));

    [Fact]
    public async Task A_type_in_two_parts_is_reported_once() => Assert.Equal(
        ["TECH102 at Sku"],
        await ProblemsIn("readonly partial record struct Sku(string Value) : ValueObject<string>; readonly partial record struct Sku;"));

    [Fact]
    public async Task The_message_names_the_type_and_what_to_write()
    {
        var problem = Assert.Single(await Analyzed.By(
            new ValueObjectTextAnalyzer(), Program("readonly record struct Sku(string Value) : ValueObject<string>;")));

        Assert.Equal(
            "Sku has no ToString of its own; override it to return the value, so that messages and logs show the value",
            problem.GetMessage());
    }

    private static async Task<string[]> ProblemsIn(string type) =>
        [.. (await Analyzed.By(new ValueObjectTextAnalyzer(), Program(type))).Select(Analyzed.Describe)];

    private static string Program(string type) => $$"""
        using NoesisVision.TechToolkit.Domain;

        {{type}}

        interface Code : ValueObject<string>;

        abstract record Text(string Value) : ValueObject<string>
        {
            public override string ToString() => Value;
        }

        abstract record SealedText(string Value) : ValueObject<string>
        {
            public sealed override string ToString() => Value;
        }

        abstract class TextClass : ValueObject<string>
        {
            public string Value { get; init; } = "";
            public override string ToString() => Value;
        }
        """;
}
