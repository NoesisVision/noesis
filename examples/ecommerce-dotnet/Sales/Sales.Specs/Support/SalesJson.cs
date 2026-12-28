using System.Text.Json;
using System.Text.Json.Serialization;
using NoesisVision.TechToolkit.Json;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The JSON of the API as a client writes and reads it:
/// a value object as its value, an enum as the name of its member.
/// </summary>
internal static class SalesJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new ValueObjectJsonConverterFactory(), new JsonStringEnumConverter() }
    };
}
