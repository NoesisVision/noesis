namespace NoesisVision.TechToolkit.Persistence.Tests;

/// <summary>
/// A mistake here loses or duplicates rows, so random changes are also checked against a simple dictionary comparison.
/// </summary>
public sealed class CollectionChangesTests
{
    private static readonly Item[] Stored = [.. Enumerable.Range(1, 10).Select(key => new Item(key, $"value {key}"))];

    [Fact]
    public void The_same_instances_are_no_change()
    {
        var changes = Between(Stored, [.. Stored]);

        Assert.True(changes.IsEmpty);
    }

    [Fact]
    public void An_equal_item_that_is_another_instance_is_no_change()
    {
        var changes = Between(Stored, [.. Stored.Select(item => item with { })]);

        Assert.True(changes.IsEmpty);
    }

    [Fact]
    public void An_item_with_the_same_key_and_other_values_is_changed()
    {
        Item[] current = [.. Stored];
        current[4] = current[4] with { Value = "edited" };

        var changes = Between(Stored, current);

        AssertChanges(([], [current[4]], []), changes);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(4)]
    [InlineData(9)]
    public void A_missing_item_is_removed_wherever_it_was(int index)
    {
        var changes = Between(Stored, [.. Stored.Where((_, position) => position != index)]);

        AssertChanges(([], [], [Stored[index]]), changes);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(4)]
    [InlineData(10)]
    public void A_new_key_is_added_wherever_it_is(int index)
    {
        var added = new Item(11, "new");
        List<Item> current = [.. Stored];
        current.Insert(index, added);

        var changes = Between(Stored, current);

        AssertChanges(([added], [], []), changes);
    }

    [Fact]
    public void A_key_that_is_removed_and_added_again_with_other_values_is_changed()
    {
        Item[] current = [.. Stored[..^1], Stored[^1] with { Value = "reused" }];

        var changes = Between(Stored, current);

        AssertChanges(([], [current[^1]], []), changes);
    }

    [Fact]
    public void Reordering_alone_is_no_change()
    {
        var changes = Between(Stored, [.. Stored.Reverse()]);

        Assert.True(changes.IsEmpty);
    }

    [Fact]
    public void Everything_new_is_added_and_everything_old_removed()
    {
        Item[] current = [new(20, "a"), new(21, "b")];

        var changes = Between(Stored, current);

        AssertChanges((current, [], Stored), changes);
    }

    [Fact]
    public void Against_nothing_stored_every_item_is_added()
    {
        var changes = Between([], Stored);

        Assert.Equal(Stored, changes.Added);
        Assert.Empty(changes.Changed);
        Assert.Empty(changes.Removed);
    }

    [Fact]
    public void With_nothing_current_every_stored_item_is_removed_as_the_same_list()
    {
        var changes = Between(Stored, []);

        Assert.Same(Stored, changes.Removed);
        Assert.Empty(changes.Added);
        Assert.Empty(changes.Changed);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(11)]
    public void Two_current_items_with_one_key_are_a_design_error(int key)
    {
        Item[] current = [.. Stored.Where(item => item.Key != key), new(key, "first"), new(key, "second")];

        Assert.Throws<DesignError>(() => Between(Stored, current));
        Assert.Throws<DesignError>(() => Between([], current));
    }

    [Fact]
    public void A_second_current_item_with_a_key_is_refused_wherever_it_stands()
    {
        var random = new Random(2026_12_29);

        for (var trial = 0; trial < 5_000; trial++)
        {
            var stored = Stored[..random.Next(0, Stored.Length + 1)];
            var current = Stored.OrderBy(item => random.Next(3) == 0 ? random.Next(20) : item.Key).Take(random.Next(1, Stored.Length + 1)).ToList();
            current.Insert(random.Next(current.Count + 1), current[random.Next(current.Count)] with { Value = "second" });

            Assert.Throws<DesignError>(() => Between(stored, current));
        }
    }

    [Fact]
    public void Random_changes_give_the_same_answer_as_a_dictionary_comparison()
    {
        var random = new Random(2026_12_12);

        for (var trial = 0; trial < 5_000; trial++)
        {
            var stored = Stored[..random.Next(0, Stored.Length + 1)];
            var current = stored.ToList();
            var nextKey = 100;
            for (var edit = random.Next(0, 8); edit > 0; edit--)
            {
                var index = current.Count == 0 ? 0 : random.Next(current.Count);
                switch (random.Next(4))
                {
                    case 0 when current.Count > 0: current[index] = current[index] with { Value = $"edited {edit}" }; break;
                    case 1 when current.Count > 0: current.RemoveAt(index); break;
                    case 2 when current.Count > 1: (current[index], current[^1]) = (current[^1], current[index]); break;
                    default: current.Insert(index, new Item(nextKey++, "added")); break;
                }
            }

            AssertChanges(DictionaryComparison(stored, current), Between(stored, current));
        }
    }

    private static CollectionChanges<Item> Between(IReadOnlyList<Item> stored, IReadOnlyList<Item> current) =>
        CollectionChanges.Between(stored, current, item => item.Key);

    // The order of the result does not matter.
    private static void AssertChanges((Item[] Added, Item[] Changed, Item[] Removed) expected, CollectionChanges<Item> actual)
    {
        Assert.Equal(expected.Added, actual.Added.OrderBy(item => item.Key));
        Assert.Equal(expected.Changed, actual.Changed.OrderBy(item => item.Key));
        Assert.Equal(expected.Removed, actual.Removed.OrderBy(item => item.Key));
    }

    private static (Item[] Added, Item[] Changed, Item[] Removed) DictionaryComparison(IReadOnlyList<Item> stored, IReadOnlyList<Item> current)
    {
        var storedByKey = stored.ToDictionary(item => item.Key);
        var currentByKey = current.ToDictionary(item => item.Key);

        return (
            [.. current.Where(item => !storedByKey.ContainsKey(item.Key)).OrderBy(item => item.Key)],
            [.. current.Where(item => storedByKey.TryGetValue(item.Key, out var before) && before != item).OrderBy(item => item.Key)],
            [.. stored.Where(item => !currentByKey.ContainsKey(item.Key)).OrderBy(item => item.Key)]);
    }

    private sealed record Item(int Key, string Value);
}
