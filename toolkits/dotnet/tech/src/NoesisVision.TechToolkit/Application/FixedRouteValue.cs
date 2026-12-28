using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Metadata of an endpoint: the value that one parameter of its route has in every request it answers, such as the
/// version in <c>/orders/v{version}</c>.
/// </summary>
/// <param name="Parameter">The name of the parameter in the route.</param>
/// <param name="Value">The value, as the path has it.</param>
[ValueObject]
public sealed record FixedRouteValue(string Parameter, string Value);
