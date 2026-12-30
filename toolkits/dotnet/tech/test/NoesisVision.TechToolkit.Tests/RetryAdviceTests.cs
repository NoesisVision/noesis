using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Tests;

public sealed class RetryAdviceTests
{
    public static TheoryData<Exception, Retry> Failures() => new()
    {
        { new TemporaryError("The bank does not answer."), Retry.Later },
        { new TimeoutException(), Retry.OnlyIfIdempotent },
        { new TaskCanceledException("The request timed out.", new TimeoutException()), Retry.OnlyIfIdempotent },
        { new InvalidValueError("An id is empty.", code: "empty-id"), Retry.Never },
        { new OutOfStock("ink"), Retry.Never },
        { new NotFoundException("Order", 7), Retry.Never },
        { new InputValidationException(new Dictionary<string, string[]>()), Retry.Never },
        { new CorruptedDataError("An agreed price has no currency."), Retry.Never },
        { new ImpossibleStateError("Prices in PLN and EUR cannot be combined."), Retry.Never },
        { new DesignError("The order is unknown."), Retry.Never },
        { new OperationCanceledException(), Retry.Unknown },
        { new InvalidOperationException(), Retry.Unknown }
    };

    [Theory]
    [MemberData(nameof(Failures), DisableDiscoveryEnumeration = true)]
    public void The_errors_of_the_toolkit_are_known(Exception exception, Retry retry) =>
        Assert.Equal(retry, Advice().For(exception));

    [Fact]
    public void A_rule_of_the_application_adds_its_exceptions_and_leaves_the_others()
    {
        var advice = Advice(exception => exception is HttpRequestException ? Retry.Later : Retry.Unknown);

        Assert.Equal(Retry.Later, advice.For(new HttpRequestException()));
        Assert.Equal(Retry.Never, advice.For(new OutOfStock("ink")));
    }

    [Fact]
    public void The_last_rule_that_knows_the_exception_decides()
    {
        var advice = Advice(
            exception => exception is OutOfStock ? Retry.OnlyIfIdempotent : Retry.Unknown,
            exception => exception is OutOfStock ? Retry.Later : Retry.Unknown,
            _ => Retry.Unknown);

        Assert.Equal(Retry.Later, advice.For(new OutOfStock("ink")));
    }

    private static RetryAdvice Advice(params RetryRule[] rules) => rules
        .Aggregate(new ServiceCollection().AddRetryAdvice(), (services, rule) => services.AddRetryRule(rule))
        .BuildServiceProvider()
        .GetRequiredService<RetryAdvice>();
}
