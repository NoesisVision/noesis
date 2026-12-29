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
                ? $"Deprecated since {retirement.Deprecated:O}, removed on {sunset:O}."
                : $"Deprecated since {retirement.Deprecated:O}.";

        return Task.CompletedTask;
    }
}
