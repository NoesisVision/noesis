using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

/// <summary>What to write to turn the stored items into the current ones.</summary>
[ValueObject]
public sealed record CollectionChanges<T>(IReadOnlyList<T> Added, IReadOnlyList<T> Changed, IReadOnlyList<T> Removed)
{
    public bool IsEmpty => Added.Count == 0 && Changed.Count == 0 && Removed.Count == 0;
}

[TechnicalService]
public static class CollectionChanges
{
    /// <summary>
    /// Finds added and removed items by key, and changed ones with <c>Equals</c>. Two current items with one key
    /// are a <see cref="DesignError"/>. The order of items does not matter.
    /// </summary>
    public static CollectionChanges<T> Between<T, TKey>(IReadOnlyList<T> stored, IReadOnlyList<T> current, Func<T, TKey> keyOf)
        where T : class
        where TKey : notnull
    {
        if (current.Count == 0)
            return new CollectionChanges<T>(Added: [], Changed: [], Removed: stored);

        var keys = EqualityComparer<TKey>.Default;
        var changes = new Changes<T, TKey>();
        int storedCount = stored.Count, currentCount = current.Count;
        int s = 0, c = 0;

        // Fast path: walk both sides together and step over single added or removed items. After any other difference,
        // the rest is matched by key in dictionaries.
        while (s < storedCount && c < currentCount)
        {
            T before = stored[s], now = current[c];
            TKey storedKey = keyOf(before), currentKey = keyOf(now);

            if (keys.Equals(storedKey, currentKey))
            {
                changes.Compare(before, now);
                s++;
                c++;
            }
            else if (s + 1 < storedCount && keys.Equals(keyOf(stored[s + 1]), currentKey))
            {
                changes.StoredOutOfStep(storedKey, before);
                s++;
            }
            else if (c + 1 < currentCount && keys.Equals(keyOf(current[c + 1]), storedKey))
            {
                changes.CurrentOutOfStep(currentKey, now);
                c++;
            }
            else
            {
                break;
            }
        }

        changes.ExpectStored(storedCount - s);
        for (; s < storedCount; s++)
            changes.StoredOutOfStep(keyOf(stored[s]), stored[s]);

        for (; c < currentCount; c++)
            changes.CurrentOutOfStep(keyOf(current[c]), current[c]);

        changes.RefuseAddedWithAKeyOf(stored, keyOf);
        return changes.Result();
    }

    [TechnicalService]
    private sealed class Changes<T, TKey>
        where T : class
        where TKey : notnull
    {
        private List<T>? _changed;
        private Dictionary<TKey, T>? _storedOutOfStep;
        private Dictionary<TKey, T>? _currentOutOfStep;

        public void Compare(T before, T now)
        {
            if (!ReferenceEquals(before, now) && !EqualityComparer<T>.Default.Equals(before, now))
                (_changed ??= []).Add(now);
        }

        public void ExpectStored(int count)
        {
            if (count > 0)
            {
                _storedOutOfStep ??= new(count);
                _storedOutOfStep.EnsureCapacity(_storedOutOfStep.Count + count);
            }
        }

        public void StoredOutOfStep(TKey key, T before)
        {
            if (_currentOutOfStep is not null && _currentOutOfStep.Remove(key, out var now))
                Compare(before, now);
            else
                (_storedOutOfStep ??= []).Add(key, before);
        }

        public void CurrentOutOfStep(TKey key, T now)
        {
            if (_storedOutOfStep is not null && _storedOutOfStep.Remove(key, out var before))
                Compare(before, now);
            else if (!(_currentOutOfStep ??= []).TryAdd(key, now))
                throw TwoWith(key);
        }

        /// <summary>An added item with the key of a stored one is the second current item with that key.</summary>
        public void RefuseAddedWithAKeyOf(IReadOnlyList<T> stored, Func<T, TKey> keyOf)
        {
            if (_currentOutOfStep is not { Count: > 0 } added)
                return;

            foreach (var before in stored)
            {
                if (added.ContainsKey(keyOf(before)))
                    throw TwoWith(keyOf(before));
            }
        }

        public CollectionChanges<T> Result() => new(
            Added: _currentOutOfStep is { Count: > 0 } ? [.. _currentOutOfStep.Values] : [],
            Changed: _changed ?? [],
            Removed: _storedOutOfStep is { Count: > 0 } ? [.. _storedOutOfStep.Values] : []);

        private static DesignError TwoWith(TKey key) => new($"Two current items have the key {key}.");
    }
}
