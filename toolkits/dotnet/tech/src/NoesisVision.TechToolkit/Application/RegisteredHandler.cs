using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>A handler that the toolkit registered, together with its decorators.</summary>
[TechnicalService]
internal sealed record RegisteredHandler(ServiceDescriptor Registration);
