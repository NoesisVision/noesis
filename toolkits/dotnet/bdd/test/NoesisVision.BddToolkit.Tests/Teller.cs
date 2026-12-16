using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit.Tests;

[ApplicationService]
public sealed class Teller
{
    [Behavior("Open an account")]
    public static UseCase<string, int> Open() => holder => Task.FromResult(holder.Length);

    public static UseCase<int, int> Count() => number => Task.FromResult(number * 2);

    public UseCase<int, int> NotStatic() => Task.FromResult;

    internal static UseCase<int, int> NotPublic() => Task.FromResult;
}
