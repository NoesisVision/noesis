using Microsoft.AspNetCore.Builder;
using NoesisVision.TechToolkit.Configuration;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class ConnectionStringsTests
{
    [Fact]
    public async Task A_missing_connection_string_is_reported_with_the_configuration_errors()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Configuration["ConnectionStrings:Database"] = null;
        await using var app = builder.AddTransactions("test").Build();

        var refused = await Assert.ThrowsAsync<InvalidOperationException>(() => app.ValidateConfiguration());

        Assert.Contains("ConnectionStrings:Database is a secret and has no default", refused.Message);
    }
}
