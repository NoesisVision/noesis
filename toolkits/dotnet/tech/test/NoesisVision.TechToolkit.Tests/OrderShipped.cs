using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed record OrderShipped(string Product) : Event;
