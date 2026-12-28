using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

public sealed class Refused(string message) : DomainError(message, code: "refused");
