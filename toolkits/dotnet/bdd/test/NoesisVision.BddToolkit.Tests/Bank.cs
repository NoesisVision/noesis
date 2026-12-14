using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

/// <summary>An application service the drivers run behind a container and behind an API.</summary>
[ApplicationService]
public static class Bank
{
    public static UseCase<string, int> Open() => holder =>
        holder.Length > 0 ? Task.FromResult(holder.Length) : throw new Refused("A holder is required.");

    public static UseCase<int, Nothing> Close() => _ => Task.FromResult(new Nothing());

    public static UseCase<Nothing, string> Holder() => _ => Task.FromResult("");

    public static UseCase<long, Coin> Coin() => _ => Task.FromResult(Tests.Coin.Gold);
}
