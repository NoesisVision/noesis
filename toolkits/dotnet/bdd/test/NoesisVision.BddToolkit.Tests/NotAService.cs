using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit.Tests;

public static class NotAService
{
    public static UseCase<int, int> Count() => Task.FromResult;
}
