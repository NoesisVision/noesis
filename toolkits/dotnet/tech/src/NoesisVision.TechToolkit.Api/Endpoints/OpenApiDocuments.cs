using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[ValueObject]
public static class OpenApiDocuments
{
    /// <summary>Route of the documents: <c>/openapi/current.json</c> and <c>/openapi/deprecated.json</c>.</summary>
    public const string Route = "/openapi/{documentName}.json";

    /// <summary>Every version of every endpoint that is not deprecated.</summary>
    public const string Current = "current";

    /// <summary>Every deprecated version of every endpoint, each with the day it is removed.</summary>
    public const string Deprecated = "deprecated";
}
