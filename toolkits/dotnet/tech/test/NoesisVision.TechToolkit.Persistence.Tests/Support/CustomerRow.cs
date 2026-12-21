namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public sealed record CustomerRow(Guid Id, string Name, string? Email, int Version) : AggregateRows<Guid>;
