using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Mvc.ApiExplorer;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Api.Endpoints;

public static partial class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Registers two OpenAPI documents: <see cref="OpenApiDocuments.Current"/> with every version of every endpoint
        /// that is not deprecated, and <see cref="OpenApiDocuments.Deprecated"/> with the deprecated ones, each saying
        /// when it is removed. Map them with <c>app.MapOpenApi(OpenApiDocuments.Route)</c>. A schema is named after its
        /// type with the namespace, e.g. <c>Shop.Ordering.PlaceOrder</c>, so that types of one name in two modules stay
        /// apart.
        /// </summary>
        /// <param name="title">The title of both documents.</param>
        /// <param name="addOpenApi">
        /// Always <c>(name, configure) =&gt; builder.Services.AddOpenApi(name, configure)</c>, written in the application:
        /// the source generator of Microsoft.AspNetCore.OpenApi reads the XML comments of the project that makes this
        /// call. That project references the package itself.
        /// </param>
        public WebApplicationBuilder AddOpenApiDocuments(string title, Action<string, Action<OpenApiOptions>> addOpenApi)
        {
            addOpenApi(OpenApiDocuments.Current, options =>
            {
                options.ShouldInclude = description => !description.IsDeprecated;
                options.CreateSchemaReferenceId = SchemaIds.WithNamespace;
                options.AddDocumentTransformer(new DocumentInfo(title, OpenApiDocuments.Current, null));
                options.AddSchemaTransformer<ValueObjectSchemas>();
            });
            addOpenApi(OpenApiDocuments.Deprecated, options =>
            {
                options.ShouldInclude = description => description.IsDeprecated;
                options.CreateSchemaReferenceId = SchemaIds.WithNamespace;
                options.AddDocumentTransformer(new DocumentInfo(title, OpenApiDocuments.Deprecated,
                    "Deprecated versions of endpoints. Each operation says when it is removed; move to its current version."));
                options.AddOperationTransformer<RetirementNotes>();
                options.AddSchemaTransformer<ValueObjectSchemas>();
            });

            return builder;
        }
    }
}
