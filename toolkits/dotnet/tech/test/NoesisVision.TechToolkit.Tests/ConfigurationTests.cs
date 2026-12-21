using Microsoft.AspNetCore.Builder;
using NoesisVision.TechToolkit.Configuration;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ConfigurationTests
{
    [Fact]
    public async Task AnApplicationWithoutADatabaseNeedsNoConnectionString()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Configuration["ConnectionStrings:Database"] = null;
        await using var app = builder.AddConfiguration().Build();

        await app.ValidateConfiguration();
    }
}
