using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>A rule scenario through a driver: every step runs a behavior, so it runs at any level.</summary>
[DomainService]
public static partial class RuleViaDriver<TInput, TOutput>;
