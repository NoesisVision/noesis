using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

public sealed class Closed() : DomainError("The account is closed.", code: "closed");
