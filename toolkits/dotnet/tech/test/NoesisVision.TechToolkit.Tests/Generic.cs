using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public static class Generic
{
    public static UseCase<T, T> Echo<T>() => Task.FromResult;
}
