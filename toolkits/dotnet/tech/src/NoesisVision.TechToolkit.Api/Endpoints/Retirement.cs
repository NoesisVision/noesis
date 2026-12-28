using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[ValueObject]
internal sealed record Retirement(DateOnly Deprecated, DateOnly? Sunset);
