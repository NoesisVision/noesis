using System.Globalization;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ValueObjectParsingTests
{
    [Fact]
    public void A_value_object_is_parsed_from_the_text_of_its_value()
    {
        Assert.True(ValueObjects.TryParse<Quantity, int>("3", out var quantity));

        Assert.Equal(new Quantity(3), quantity);
    }

    [Theory]
    [InlineData("three")]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("0")]
    public void Text_that_is_no_value_or_a_value_that_the_value_object_refuses_is_not_parsed(string? text) =>
        Assert.False(ValueObjects.TryParse<Quantity, int>(text, out _));

    [Fact]
    public void A_missing_resource_keeps_the_message_it_is_given_or_names_the_resource_and_its_id()
    {
        Assert.Equal("Order '7' was not found.", new NotFoundException("Order", 7).Message);
        Assert.Equal("Order '7' was not found.", new NotFoundException("Order", new Quantity(7)).Message);
        Assert.Equal("Order '7' was not found.", new NotFoundException("Order '7' was not found.").Message);
    }

    private readonly record struct Quantity : ValueObject<int>
    {
        public Quantity(int value) => Value = value;

        public int Value { get; init => field = value > 0 ? value : throw new FixableDomainError("A quantity must be positive.", "quantity-not-positive"); }

        public override string ToString() => Value.ToString(CultureInfo.InvariantCulture);
    }
}
