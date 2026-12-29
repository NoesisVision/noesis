using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[TechnicalService]
internal static class MemberNames
{
    /// <summary>The path of a C# member under the naming policy of the JSON options: <c>Lines[1].UnitPrice</c> gives <c>lines[1].unitPrice</c>.</summary>
    public static string InJson(string member, HttpContext http)
    {
        var naming = http.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value.SerializerOptions.PropertyNamingPolicy;

        return naming is null ? member : string.Join('.', member.Split('.').Select(naming.ConvertName));
    }
}
