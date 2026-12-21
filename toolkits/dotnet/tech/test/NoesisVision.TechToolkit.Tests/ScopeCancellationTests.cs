using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ScopeCancellationTests
{
    [Fact]
    public async Task A_scope_outside_a_host_is_never_cancelled_by_shutdown()
    {
        await using var services = Services();
        await using var scope = services.CreateAsyncScope();

        Assert.False(scope.ServiceProvider.GetRequiredService<CancellationProvider>().Token.IsCancellationRequested);
        Assert.True(scope.ServiceProvider.GetRequiredService<CancellationProvider>().Token.CanBeCanceled);
    }

    [Fact]
    public async Task A_token_bound_to_the_scope_cancels_it_and_cannot_be_undone_by_binding_another()
    {
        using var aborted = new CancellationTokenSource();
        await using var services = Services();
        await using var scope = services.CreateAsyncScope();
        var cancellation = scope.ServiceProvider.GetRequiredService<ScopeCancellation>();

        cancellation.CancelWhen(aborted.Token);
        await aborted.CancelAsync();
        cancellation.CancelWhen(CancellationToken.None);

        Assert.True(scope.ServiceProvider.GetRequiredService<CancellationProvider>().Token.IsCancellationRequested);
    }

    private static ServiceProvider Services() => new ServiceCollection()
        .AddScopeCancellation()
        .BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
}
