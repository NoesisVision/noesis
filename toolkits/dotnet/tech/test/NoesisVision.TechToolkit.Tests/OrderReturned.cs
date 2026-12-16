using NoesisVision.TechToolkit.Messages;

namespace NoesisVision.TechToolkit.Tests;

public sealed record OrderReturned(string Product) : DomainEvent;
