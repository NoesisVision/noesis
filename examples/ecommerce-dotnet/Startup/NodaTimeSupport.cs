using System.Data;
using Dapper;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NodaTime;
using NodaTime.Serialization.SystemTextJson;

namespace MyCompany.ECommerce.Monolith.Startup;

/// <summary>Lets the JSON of the API, its OpenAPI documents and Dapper use the types of NodaTime.</summary>
internal static class NodaTimeSupport
{
    public static WebApplicationBuilder AddNodaTime(this WebApplicationBuilder builder)
    {
        builder.Services.ConfigureHttpJsonOptions(options =>
            options.SerializerOptions.ConfigureForNodaTime(DateTimeZoneProviders.Tzdb));
        SqlMapper.AddTypeHandler(new InstantHandler());
        return builder;
    }

    public static Task DescribeInstant(
        OpenApiSchema schema,
        OpenApiSchemaTransformerContext context,
        CancellationToken cancellationToken)
    {
        if (context.JsonTypeInfo.Type == typeof(Instant))
        {
            schema.Type = JsonSchemaType.String;
            schema.Format = "date-time";
        }

        return Task.CompletedTask;
    }

    /// <summary>Npgsql maps an Instant itself; Dapper only has to let it through.</summary>
    private sealed class InstantHandler : SqlMapper.TypeHandler<Instant>
    {
        public override void SetValue(IDbDataParameter parameter, Instant value) => parameter.Value = value;

        public override Instant Parse(object value) => (Instant)value;
    }
}
