using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

public sealed class Refused(string message) : FixableDomainError(message, code: "refused");
