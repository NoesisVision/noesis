using System.Text.Json;
using System.Text.Json.Serialization;
using NodaTime;
using NodaTime.Serialization.SystemTextJson;
using NoesisVision.TechToolkit.Json;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal static class SalesJson
{
    public static readonly JsonSerializerOptions Options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
    {
        Converters = { new ValueObjectJsonConverterFactory(), new JsonStringEnumConverter() }
    }.ConfigureForNodaTime(DateTimeZoneProviders.Tzdb);
}
