using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;
using NodaTime.Serialization.SystemTextJson;

namespace NoesisVision.TechToolkit.Api.Endpoints;

public static partial class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Reads and writes the types of NodaTime in the JSON of requests and responses, and describes them in every
        /// OpenAPI document: an <see cref="Instant"/> is <c>"2026-03-31T12:15:30Z"</c>, a <see cref="LocalDate"/> is
        /// <c>"2026-03-31"</c>, a <see cref="Period"/> is <c>"P1M"</c> and a <see cref="Duration"/> is <c>"30:15:00"</c>.
        /// A text that is no such value is a 400.
        /// </summary>
        public WebApplicationBuilder AddNodaTimeJson()
        {
            builder.Services.ConfigureHttpJsonOptions(options =>
                options.SerializerOptions.ConfigureForNodaTime(new NodaJsonSettings(DateTimeZoneProviders.Tzdb)
                {
                    PeriodConverter = NodaConverters.NormalizingIsoPeriodConverter
                }));
            builder.Services.ConfigureAll<OpenApiOptions>(options => options.AddSchemaTransformer<NodaTimeSchemas>());

            return builder;
        }
    }
}
