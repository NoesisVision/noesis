namespace NoesisVision.TechToolkit.Tests;

/// <summary>An application service with a generic behavior.</summary>
public static class Generic
{
    public static UseCase<T, T> Echo<T>() => Task.FromResult;
}
