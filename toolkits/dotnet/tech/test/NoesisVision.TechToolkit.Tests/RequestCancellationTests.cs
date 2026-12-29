using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Tests;

public sealed class RequestCancellationTests
{
    [Fact]
    public async Task Work_is_cancelled_by_a_request_timeout_that_is_set_before()
    {
        var token = CancellationToken.None;
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddRequestTimeouts();
        builder.AddRequestCancellation();
        await using var app = builder.Build();
        app.UseRequestTimeouts();
        app.UseRequestCancellation();
        app.MapGet("/work", (CancellationProvider cancellation) =>
        {
            token = cancellation.Token;
            return Task.Delay(TimeSpan.FromSeconds(10), token);
        }).WithRequestTimeout(TimeSpan.FromMilliseconds(50));
        await app.StartAsync(TestContext.Current.CancellationToken);

        var response = await app.GetTestClient().GetAsync("/work", TestContext.Current.CancellationToken);

        Assert.Equal(504, (int)response.StatusCode);
        Assert.True(token.IsCancellationRequested);
    }
}
