using Microsoft.CodeAnalysis;
using NoesisVision.TechToolkit.Analyzers;

namespace NoesisVision.TechToolkit.Tests;

public sealed class DefaultValueObjectTests
{
    [Theory]
    [InlineData("OrderId M() => default;", "default")]
    [InlineData("OrderId M() => default(OrderId);", "default(OrderId)")]
    [InlineData("object M() => default(Money);", "default(Money)")]
    [InlineData("OrderId M() => new OrderId();", "new OrderId()")]
    [InlineData("Money M() => new();", "new()")]
    [InlineData("OrderId M() => new OrderId { };", "new OrderId { }")]
    [InlineData("Order M() => new(Id: default, null);", "default")]
    [InlineData("OrderId M(bool found) => found ? OrderId.New() : default;", "default")]
    [InlineData("void M(OrderId id = default) { }", "default")]
    [InlineData("record Line(OrderId Id = default);", "default")]
    [InlineData("OrderId id = default;", "default")]
    [InlineData("OrderId M(OrderId? id) => id.GetValueOrDefault();", "id.GetValueOrDefault()")]
    [InlineData("OrderId M(List<OrderId> ids) => ids.FirstOrDefault();", "ids.FirstOrDefault()")]
    [InlineData("OrderId M(List<OrderId> ids) => ids.SingleOrDefault(id => id.Value != Guid.Empty);", "ids.SingleOrDefault(id => id.Value != Guid.Empty)")]
    [InlineData("Money M(Dictionary<int, Money> prices) => prices.GetValueOrDefault(7);", "prices.GetValueOrDefault(7)")]
    [InlineData("OrderId M(List<OrderId> ids) => ids.Find(id => id.Value != Guid.Empty);", "ids.Find(id => id.Value != Guid.Empty)")]
    [InlineData("OrderId M(OrderId[] ids) => Array.FindLast(ids, id => true);", "Array.FindLast(ids, id => true)")]
    public async Task A_value_object_that_no_constructor_checked_is_an_error(string member, string at) =>
        Assert.Equal([$"TECH101 at {at}"], await ProblemsIn(member));

    [Theory]
    [InlineData("OrderId M() => new(Guid.NewGuid());")]
    [InlineData("OrderId M() => new OrderId { Value = Guid.NewGuid() };")]
    [InlineData("OrderId? M() => default;")]
    [InlineData("OrderId? M() => default(OrderId?);")]
    [InlineData("void M(OrderId? id = default) { }")]
    [InlineData("OrderId M(OrderId? id) => id.GetValueOrDefault(OrderId.New());")]
    [InlineData("OrderId M(List<OrderId> ids) => ids.FirstOrDefault(OrderId.New());")]
    [InlineData("OrderId? M(List<OrderId?> ids) => ids.FirstOrDefault();")]
    [InlineData("Money M(Dictionary<int, Money> prices) => prices.GetValueOrDefault(7, new Money(0, \"PLN\"));")]
    [InlineData("bool M(string text, out OrderId id) { id = default; return false; }")]
    [InlineData("bool M(OrderId id) => id == default;")]
    [InlineData("bool M(OrderId id) => default != id;")]
    [InlineData("T? M<T>() => default;")]
    [InlineData("Guid M() => default;")]
    [InlineData("Name? M() => default;")]
    [InlineData("Unit M() => default;")]
    [InlineData("Unit M() => new();")]
    [InlineData("Count M() => new();")]
    [InlineData("NotAValueObject M() => default;")]
    [InlineData("OrderId? M(List<OrderId?> ids) => ids.Find(id => id is null);")]
    [InlineData("OrderId M() => Find<OrderId>(1); T Find<T>(int id) => throw new KeyNotFoundException();")]
    [InlineData("OrderId M() => FindOrDefault(); OrderId FindOrDefault() => OrderId.New();")]
    public async Task Any_other_value_is_not(string member) => Assert.Empty(await ProblemsIn(member));

    [Fact]
    public async Task A_struct_over_one_value_needs_no_annotation() => Assert.Equal(
        ["TECH101 at default"],
        await ProblemsIn("readonly record struct Sku(string Value) : NoesisVision.TechToolkit.Domain.ValueObject<string>; Sku M() => default;"));

    [Fact]
    public async Task The_message_names_the_type_and_what_to_write()
    {
        var problem = Assert.Single(await Analyze("OrderId M() => default;"));

        Assert.Equal(
            "'default' can give OrderId that no constructor has checked; call its constructor or a factory, or use 'OrderId?' for a value that may be missing",
            problem.GetMessage());
    }

    private static async Task<string[]> ProblemsIn(string member) => [.. (await Analyze(member)).Select(Analyzed.Describe)];

    private static Task<IReadOnlyList<Diagnostic>> Analyze(string member) => Analyzed.By(new DefaultValueObjectAnalyzer(), Program(member));

    private static string Program(string member) => $$"""
        using System;
        using System.Collections.Generic;
        using System.Linq;
        using NoesisVision.Annotations.Logical;

        class Program
        {
            {{member}}
        }

        [ValueObject]
        readonly record struct OrderId
        {
            public Guid Value { get; init; }
            public OrderId(Guid value) => Value = value;
            public static OrderId New() => new(Guid.NewGuid());
        }

        [ValueObject]
        readonly record struct Money(decimal Value, string Currency);

        [ValueObject]
        sealed record Name(string Value);

        [ValueObject]
        readonly record struct Unit;

        [ValueObject]
        readonly record struct Count(int Value)
        {
            public Count() : this(1) { }
        }

        readonly record struct NotAValueObject(int Value);

        sealed record Order(OrderId Id, Name? Name);
        """;
}
