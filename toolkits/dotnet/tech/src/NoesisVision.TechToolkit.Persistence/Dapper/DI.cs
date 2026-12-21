using Dapper;
using Microsoft.AspNetCore.Builder;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Dapper;

[TechnicalService]
public static class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Maps <c>snake_case</c> columns to properties. This setting is global for the process, so call it once at
        /// startup.
        /// </summary>
        public WebApplicationBuilder AddDapper()
        {
            DefaultTypeMap.MatchNamesWithUnderscores = true;

            return builder;
        }
    }
}
