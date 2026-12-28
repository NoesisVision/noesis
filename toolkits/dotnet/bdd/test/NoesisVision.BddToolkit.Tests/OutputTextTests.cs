using System.Collections.Immutable;
using System.Globalization;

namespace NoesisVision.BddToolkit.Tests;

public sealed class OutputTextTests
{
    private static readonly Guid Id = new("6f1b2c3d-0000-0000-0000-000000000001");

    public static TheoryData<object?, string> Outputs => new()
    {
        { null, "null" },
        { "two\nlines", "\"two\\nlines\"" },
        { true, "True" },
        { Coin.Gold, "Gold" },
        { 1.5m, "1.5" },
        { new DateOnly(2026, 12, 28), "12/28/2026" },
        { (1, "a"), "(1, \"a\")" },
        { new[] { 1, 2 }, "[1, 2]" },
        { Array.Empty<int>(), "[]" },
        { default(ImmutableArray<int>), "ImmutableArray<int> that throws InvalidOperationException" },
        { Enumerable.Range(1, 12), "[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, …]" },
        {
            new Statement(new AccountId(Id), [new Entry(5, null)]),
            $"Statement {{ Account = AccountId {{ Value = {Id} }}, Entries = [Entry {{ Amount = 5, Note = null }}] }}"
        },
        { new Plain { Name = "vault" }, "Plain { Name = \"vault\" }" },
        { new WithOwnText(), "its own text" },
        { new RecordWithOwnText(1), "a record's own text" },
        { new Broken(), "Broken { Fine = 1, Failing = <NotSupportedException> }" },
        { new Uri("https://example.com/"), "https://example.com/" },
        { new Action(() => { }), "System.Action" }
    };

    [Theory]
    [MemberData(nameof(Outputs), DisableDiscoveryEnumeration = true)]
    public void AnOutputIsWrittenWithTheValuesItHolds(object? output, string expected)
    {
        CultureInfo.CurrentCulture = new CultureInfo("") { NumberFormat = { NumberDecimalSeparator = "," } };

        Assert.Equal(expected, OutputText.Of(output));
    }

    [Fact]
    public void AnOutputThatHoldsItselfOrVeryMuchIsCut()
    {
        var node = new Node { Text = new string('x', 100) };
        node.Next = [node, node, node];

        var text = OutputText.Of(node);

        Assert.InRange(text.Length, 1000, 2100);
        Assert.EndsWith("…", text);
    }

    private readonly record struct AccountId(Guid Value);

    private sealed record Entry(int Amount, string? Note);

    private sealed record Statement(AccountId Account, IReadOnlyList<Entry> Entries);

    private sealed class Plain
    {
        public required string Name { get; init; }
    }

    private sealed class WithOwnText
    {
        public int Hidden => 1;

        public override string ToString() => "its own text";
    }

    private sealed record RecordWithOwnText(int Hidden)
    {
        public override string ToString() => "a record's own text";
    }

    private sealed class Broken
    {
        public int Fine => 1;

        public int Failing => throw new NotSupportedException();
    }

    private sealed class Node
    {
        public required string Text { get; init; }

        public Node[] Next { get; set; } = [];
    }
}
