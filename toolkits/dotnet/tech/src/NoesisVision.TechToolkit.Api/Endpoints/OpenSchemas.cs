using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal sealed class OpenSchemas : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        schema.AdditionalPropertiesAllowed = true;
        return Task.CompletedTask;
    }
}
