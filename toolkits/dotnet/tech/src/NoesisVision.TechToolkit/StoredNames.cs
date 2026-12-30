using System.Reflection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>The stored names of all members of one enum, read once from their <see cref="StoredAsAttribute"/>.</summary>
[TechnicalService]
internal sealed class StoredNames<T> where T : struct, Enum
{
    private static readonly Lazy<StoredNames<T>> Read = new(() => new StoredNames<T>());

    public static StoredNames<T> All => Read.Value;

    private readonly Dictionary<T, string> _names = [];
    private readonly Dictionary<string, T> _members = [];

    private StoredNames()
    {
        foreach (var field in typeof(T).GetFields(BindingFlags.Public | BindingFlags.Static))
        {
            var name = field.GetCustomAttribute<StoredAsAttribute>()?.Name
                ?? throw new DesignError($"{typeof(T).Name}.{field.Name} has no stored name. Give it one with [StoredAs].");
            var member = Enum.Parse<T>(field.Name);
            if (!_members.TryAdd(name, member))
                throw new DesignError($"Two members of {typeof(T).Name} are stored as {name}.");

            if (!_names.TryAdd(member, name))
                throw new DesignError($"{typeof(T).Name}.{field.Name} has the value of another member, so it cannot have a stored name of its own.");
        }
    }

    public string NameOf(T member) => _names.TryGetValue(member, out var name)
        ? name
        : throw new DesignError($"{typeof(T).Name} has no member {member}.");

    public T MemberOf(string name) => _members.TryGetValue(name, out var member)
        ? member
        : throw new CorruptedDataError($"No member of {typeof(T).Name} is stored as {name}.");
}
