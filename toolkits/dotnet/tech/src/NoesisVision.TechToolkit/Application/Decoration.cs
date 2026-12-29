using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>An open generic decorator, and the open generic service that it wraps.</summary>
[ValueObject]
internal sealed record Decoration(Type Service, Type Decorator);
