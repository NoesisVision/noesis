using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal sealed class RetirementNotes : IOpenApiOperationTransformer
{
    public Task TransformAsync(
        OpenApiOperation operation, OpenApiOperationTransformerContext context, CancellationToken cancellationToken)
    {
        operation.Deprecated = true;
        if (context.Description.ActionDescriptor.EndpointMetadata.OfType<Retirement>().FirstOrDefault() is { } retirement)
            operation.Description = retirement.Sunset is { } sunset
                ? $"Deprecated since {retirement.Deprecated:yyyy-MM-dd}, removed on {sunset:yyyy-MM-dd}."
                : $"Deprecated since {retirement.Deprecated:yyyy-MM-dd}.";

        return Task.CompletedTask;
    }
}
