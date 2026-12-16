using NoesisVision.TechToolkit.Messages;

namespace NoesisVision.TechToolkit.Tests;

public sealed record OrderShipped(string Product) : DomainEvent;
